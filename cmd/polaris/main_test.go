package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/VeloxSpace/polaris/internal/shared"
	"github.com/VeloxSpace/polaris/internal/store"
)

func TestSessionRoundTripTamperingAndLogoutRevocation(t *testing.T) {
	app := &App{cfg: Config{AdminUser: "admin", SessionSecret: []byte(strings.Repeat("s", 64)), ExternalURL: "https://status.example.com"}}
	value, err := app.createSession("admin")
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest("GET", "https://status.example.com/api/me", nil)
	req.AddCookie(&http.Cookie{Name: sessionCookieName, Value: value})
	if _, ok := app.authenticate(req); !ok {
		t.Fatal("valid session cookie was rejected")
	}
	tampered := httptest.NewRequest("GET", "https://status.example.com/api/me", nil)
	tampered.AddCookie(&http.Cookie{Name: sessionCookieName, Value: value + "x"})
	if _, ok := app.authenticate(tampered); ok {
		t.Fatal("tampered session cookie was accepted")
	}

	logout := httptest.NewRequest("POST", "https://status.example.com/api/logout", nil)
	logout.Header.Set("Origin", "https://status.example.com")
	logout.Header.Set("X-Polaris-Request", "1")
	logout.AddCookie(&http.Cookie{Name: sessionCookieName, Value: value})
	response := httptest.NewRecorder()
	app.logout(response, logout)
	if response.Code != http.StatusOK {
		t.Fatalf("logout failed: %d %s", response.Code, response.Body.String())
	}
	if _, ok := app.authenticate(req); ok {
		t.Fatal("session remained valid after logout")
	}
}

func TestLoginLimiter(t *testing.T) {
	limiter := &loginLimiter{entries: make(map[string]loginBucket)}
	now := time.Now()
	for attempt := 0; attempt < 8; attempt++ {
		if !limiter.Allow("192.0.2.1", now) {
			t.Fatalf("login attempt %d was unexpectedly blocked", attempt+1)
		}
	}
	if limiter.Allow("192.0.2.1", now) {
		t.Fatal("ninth login attempt was not blocked")
	}
	if !limiter.Allow("192.0.2.1", now.Add(16*time.Minute)) {
		t.Fatal("limiter did not reset after the timeout")
	}
}

func TestMutationOriginRequiresExpectedOriginAndHeader(t *testing.T) {
	app := &App{cfg: Config{ExternalURL: "https://status.example.com"}}
	req := httptest.NewRequest("POST", "https://status.example.com/api/nodes/token", nil)
	req.Header.Set("Origin", "https://status.example.com")
	req.Header.Set("X-Polaris-Request", "1")
	if !app.validMutationOrigin(req) {
		t.Fatal("same-origin request was rejected")
	}
	req.Header.Set("Origin", "https://attacker.example")
	if app.validMutationOrigin(req) {
		t.Fatal("cross-origin request was accepted")
	}
}

func TestProbeReportUsesTokenBoundNodeIdentity(t *testing.T) {
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	token, err := st.CreateToken("node-01", "Node One")
	if err != nil {
		t.Fatal(err)
	}
	app := &App{store: st}
	body := `{"node_id":"node-01","cpu_count":2,"cpu_percent":20,"mem_total_bytes":1000,"mem_used_bytes":400,"disk_total_bytes":2000,"disk_used_bytes":1000,"rx_bytes":1234,"tx_bytes":5678,"latencies":[]}`
	req := httptest.NewRequest("POST", "https://status.example.com/api/v1/report", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	response := httptest.NewRecorder()
	app.receiveReport(response, req)
	if response.Code != http.StatusNoContent {
		t.Fatalf("expected 204, got %d: %s", response.Code, response.Body.String())
	}
	nodes := st.Nodes()
	if len(nodes) != 1 || nodes[0].Name != "Node One" || nodes[0].MemPercent != 40 {
		t.Fatalf("report was not stored with token-bound name and derived metrics: %#v", nodes)
	}

	mismatchBody := strings.Replace(body, `"node-01"`, `"other-node"`, 1)
	mismatch := httptest.NewRequest("POST", "https://status.example.com/api/v1/report", strings.NewReader(mismatchBody))
	mismatch.Header.Set("Content-Type", "application/json")
	mismatch.Header.Set("Authorization", "Bearer "+token)
	mismatchResponse := httptest.NewRecorder()
	app.receiveReport(mismatchResponse, mismatch)
	if mismatchResponse.Code != http.StatusForbidden {
		t.Fatalf("expected spoofed node ID to be rejected with 403, got %d", mismatchResponse.Code)
	}
}

func TestPublicConfigDoesNotExposeTurnstileSecret(t *testing.T) {
	app := &App{cfg: Config{TurnstileSiteKey: "public-site-key", TurnstileSecret: "private-secret"}}
	req := httptest.NewRequest("GET", "https://status.example.com/api/public-config", nil)
	response := httptest.NewRecorder()
	app.publicConfig(response, req)
	if strings.Contains(response.Body.String(), "private-secret") {
		t.Fatal("public configuration exposed the Turnstile secret")
	}
	if !strings.Contains(response.Body.String(), "public-site-key") {
		t.Fatal("public configuration omitted the Turnstile site key")
	}
}

func TestIndexHasSecurityHeaders(t *testing.T) {
	app := &App{}
	handler := app.securityHeaders(http.HandlerFunc(app.index))
	req := httptest.NewRequest("GET", "https://status.example.com/", nil)
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, req)
	if response.Code != http.StatusOK {
		t.Fatalf("expected page status 200, got %d", response.Code)
	}
	if response.Header().Get("X-Content-Type-Options") != "nosniff" || response.Header().Get("X-Frame-Options") != "DENY" {
		t.Fatal("essential browser security headers are missing")
	}
	if !strings.Contains(response.Header().Get("Content-Security-Policy"), "frame-ancestors 'none'") {
		t.Fatal("frame restrictions are missing from CSP")
	}
}

func TestSecretEnvPrefersMountedFile(t *testing.T) {
	path := filepath.Join(t.TempDir(), "secret-value")
	if err := os.WriteFile(path, []byte("mounted-secret\n"), 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("POLARIS_TEST_SECRET_FILE", path)
	t.Setenv("POLARIS_TEST_SECRET", "environment-secret")
	value, err := secretEnv("POLARIS_TEST_SECRET")
	if err != nil {
		t.Fatal(err)
	}
	if value != "mounted-secret" {
		t.Fatalf("expected mounted file to take precedence, got %q", value)
	}
}

func TestReportUsesTrustedCloudflareIPOnlyAsFallback(t *testing.T) {
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	token, err := st.CreateToken("edge-01", "Edge")
	if err != nil {
		t.Fatal(err)
	}
	app := &App{cfg: Config{TrustProxyHeaders: true, EnableGeoLookup: false}, store: st}
	body := `{"node_id":"edge-01","cpu_count":1,"mem_total_bytes":100,"disk_total_bytes":100,"latencies":[]}`
	req := httptest.NewRequest("POST", "https://status.example.com/api/v1/report", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("CF-Connecting-IP", "8.8.4.4")
	response := httptest.NewRecorder()
	app.receiveReport(response, req)
	if response.Code != http.StatusNoContent {
		t.Fatalf("report failed: %d %s", response.Code, response.Body.String())
	}
	node, ok := st.Node("edge-01")
	if !ok || node.PublicIPv4 != "8.8.4.4" {
		t.Fatalf("trusted report IP was not used as fallback: %#v", node)
	}
}

func TestReportDoesNotReplaceAgentDetectedIPWithProxyHeader(t *testing.T) {
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	token, err := st.CreateToken("edge-02", "Edge")
	if err != nil {
		t.Fatal(err)
	}
	app := &App{cfg: Config{TrustProxyHeaders: true, EnableGeoLookup: false}, store: st}
	body := `{"node_id":"edge-02","cpu_count":1,"public_ipv4":"8.8.8.8","mem_total_bytes":100,"disk_total_bytes":100,"latencies":[]}`
	req := httptest.NewRequest("POST", "https://status.example.com/api/v1/report", strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("CF-Connecting-IP", "8.8.4.4")
	response := httptest.NewRecorder()
	app.receiveReport(response, req)
	if response.Code != http.StatusNoContent {
		t.Fatalf("report failed: %d %s", response.Code, response.Body.String())
	}
	node, ok := st.Node("edge-02")
	if !ok || node.PublicIPv4 != "8.8.8.8" {
		t.Fatalf("proxy header overrode detected agent IP: %#v", node)
	}
}

func TestUpdateNodeMetadataEndpoint(t *testing.T) {
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	if _, err := st.CreateToken("managed-01", "Managed node"); err != nil {
		t.Fatal(err)
	}
	app := &App{cfg: Config{AdminUser: "admin", SessionSecret: []byte(strings.Repeat("s", 64)), ExternalURL: "https://status.example.com"}, store: st}
	session, err := app.createSession("admin")
	if err != nil {
		t.Fatal(err)
	}
	body := `{"expiry_date":"2030-01-01","price_usd":3.5,"monthly_quota_bytes":1073741824,"total_quota_bytes":10737418240,"public_ipv4_override":"9.9.9.9","country_override":"Testland","country_code_override":"US"}`
	req := httptest.NewRequest("PATCH", "https://status.example.com/api/nodes/managed-01/metadata", strings.NewReader(body))
	req.SetPathValue("id", "managed-01")
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Origin", "https://status.example.com")
	req.Header.Set("X-Polaris-Request", "1")
	req.AddCookie(&http.Cookie{Name: sessionCookieName, Value: session})
	response := httptest.NewRecorder()
	app.updateNodeMetadata(response, req)
	if response.Code != http.StatusOK {
		t.Fatalf("metadata patch failed: %d %s", response.Code, response.Body.String())
	}
	node, ok := st.Node("managed-01")
	if !ok || node.ExpiryDate != "2030-01-01" || node.PriceUSD == nil || *node.PriceUSD != 3.5 || node.MonthlyQuotaBytes != 1073741824 || node.TotalQuotaBytes != 10737418240 || node.PublicIPv4 != "9.9.9.9" || node.Country != "Testland" {
		t.Fatalf("metadata was not saved: %#v", node)
	}
}

func TestRolloverExpiredNodes(t *testing.T) {
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	setup := func(id, expiry, cycle string) {
		t.Helper()
		if _, err := st.CreateToken(id, "Rollover node"); err != nil {
			t.Fatal(err)
		}
		if err := st.UpdateMetadata(id, store.MetadataUpdate{ExpiryDate: expiry, BillingCycle: cycle}); err != nil {
			t.Fatal(err)
		}
	}
	today := time.Now().UTC().Truncate(24 * time.Hour)
	pastYearly := today.AddDate(-1, 0, -10).Format("2006-01-02")
	pastMonthly := today.AddDate(0, -2, -5).Format("2006-01-02")
	future := today.AddDate(0, 0, 30).Format("2006-01-02")
	setup("roll-yearly", pastYearly, "yearly")
	setup("roll-monthly", pastMonthly, "monthly")
	setup("roll-future", future, "yearly")
	setup("roll-nocycle", pastYearly, "")
	app := &App{store: st}
	app.rolloverExpiredNodes()
	check := func(id string, want string) {
		t.Helper()
		node, ok := st.Node(id)
		if !ok {
			t.Fatalf("node %s not found", id)
		}
		if want == "future" {
			rolled, err := time.Parse("2006-01-02", node.ExpiryDate)
			if err != nil {
				t.Fatalf("node %s has an invalid expiry date: %q", id, node.ExpiryDate)
			}
			if rolled.Before(today) {
				t.Fatalf("node %s expiry still in the past: %q", id, node.ExpiryDate)
			}
			return
		}
		if node.ExpiryDate != want {
			t.Fatalf("node %s expiry = %q, want %q", id, node.ExpiryDate, want)
		}
	}
	check("roll-yearly", "future")
	check("roll-monthly", "future")
	check("roll-future", future)
	check("roll-nocycle", pastYearly)
	node, _ := st.Node("roll-yearly")
	rolled, _ := time.Parse("2006-01-02", node.ExpiryDate)
	if !rolled.AddDate(-1, 0, 0).Before(today) {
		t.Fatalf("yearly expiry rolled too far: %q", node.ExpiryDate)
	}
	app.rolloverExpiredNodes()
	node, _ = st.Node("roll-yearly")
	if node.ExpiryDate != rolled.Format("2006-01-02") {
		t.Fatalf("second rollover changed the date: %q", node.ExpiryDate)
	}
}

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestCoreNotifications(t *testing.T) {
	var sent []string
	app := &App{
		cfg:         Config{DataDir: t.TempDir(), TelegramBotToken: "test-token", TelegramChatID: "123"},
		notifyState: make(map[string]time.Time),
		telegramClient: &http.Client{Transport: roundTripFunc(func(r *http.Request) (*http.Response, error) {
			body, _ := io.ReadAll(r.Body)
			sent = append(sent, string(body))
			return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader("{}")), Header: make(http.Header)}, nil
		})},
	}
	yes, no := true, false
	now := time.Now().UTC()
	node := shared.Report{
		NodeID: "rn", Name: "RN-US-VeloX", LastSeen: now, UptimeSeconds: 86400,
		SingBoxSeen: true, SingBoxRunning: &no,
	}

	// First absence only starts the debounce clock.
	app.checkNotifications([]shared.Report{node})
	if len(sent) != 0 {
		t.Fatalf("alert sent before debounce: %v", sent)
	}
	// Still absent after the debounce window: one down alert.
	app.notifyState["miss:rn:core:sing-box"] = now.Add(-61 * time.Second)
	app.checkNotifications([]shared.Report{node})
	if len(sent) != 1 || !strings.Contains(sent[0], "sing-box down") || !strings.Contains(sent[0], "(Taipei)") {
		t.Fatalf("expected one sing-box down alert with Taipei time, got %v", sent)
	}
	// No repeat while still down.
	app.checkNotifications([]shared.Report{node})
	if len(sent) != 1 {
		t.Fatalf("duplicate down alert: %v", sent)
	}
	// Recovery sends once and clears state.
	node.SingBoxRunning = &yes
	app.checkNotifications([]shared.Report{node})
	if len(sent) != 2 || !strings.Contains(sent[1], "sing-box recovered") {
		t.Fatalf("expected recovery alert, got %v", sent)
	}
	if _, ok := app.notifyState["tg:rn:core:sing-box"]; ok {
		t.Fatal("alert state not cleared after recovery")
	}

	// A core never seen on the node never alerts.
	sent = nil
	unseen := shared.Report{NodeID: "gcp", Name: "GCP", LastSeen: now, UptimeSeconds: 86400, XrayRunning: &no}
	app.notifyState["miss:gcp:core:xray"] = now.Add(-time.Hour)
	app.checkNotifications([]shared.Report{unseen})
	if len(sent) != 0 {
		t.Fatalf("never-seen core alerted: %v", sent)
	}

	// Post-boot grace suppresses the down alert.
	booting := shared.Report{NodeID: "rn", Name: "RN-US-VeloX", LastSeen: now, UptimeSeconds: 60, SingBoxSeen: true, SingBoxRunning: &no}
	app.notifyState["miss:rn:core:sing-box"] = now.Add(-time.Hour)
	app.checkNotifications([]shared.Report{booting})
	if len(sent) != 0 {
		t.Fatalf("down alert during boot grace: %v", sent)
	}

	// Forgotten core clears alert state silently, no recovery message.
	app.notifyState["tg:rn:core:sing-box"] = now
	forgotten := shared.Report{NodeID: "rn", Name: "RN-US-VeloX", LastSeen: now, UptimeSeconds: 86400, SingBoxRunning: &no}
	app.checkNotifications([]shared.Report{forgotten})
	if len(sent) != 0 {
		t.Fatalf("forgotten core sent a message: %v", sent)
	}
	if _, ok := app.notifyState["tg:rn:core:sing-box"]; ok {
		t.Fatal("forgotten core alert state not cleared")
	}
}

func TestAddMonthsClamped(t *testing.T) {
	cases := []struct {
		in     string
		months int
		want   string
	}{
		{"2026-01-31", 1, "2026-02-28"},
		{"2024-01-31", 1, "2024-02-29"},
		{"2024-02-29", 12, "2025-02-28"},
		{"2026-12-11", 12, "2027-12-11"},
		{"2026-03-31", 1, "2026-04-30"},
	}
	for _, c := range cases {
		in, err := time.Parse("2006-01-02", c.in)
		if err != nil {
			t.Fatal(err)
		}
		if got := addMonthsClamped(in, c.months).Format("2006-01-02"); got != c.want {
			t.Errorf("addMonthsClamped(%s, %d) = %s, want %s", c.in, c.months, got, c.want)
		}
	}
}
