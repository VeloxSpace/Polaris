package main

import (
	"net"
	"os"
	"path/filepath"
	"testing"
)

func TestParseProbeTargetsDefaultCandidates(t *testing.T) {
	targets, err := parseProbeTargets("")
	if err != nil {
		t.Fatal(err)
	}
	if len(targets) != 3 {
		t.Fatalf("expected three default targets, got %d", len(targets))
	}
	if targets[0].Name != "CT" || targets[1].Name != "CU" || targets[2].Name != "CM" {
		t.Fatalf("unexpected default target labels: %#v", targets)
	}
}

func TestParseProbeTargetsSupportsCustomAndIPv6Targets(t *testing.T) {
	targets, err := parseProbeTargets("Los-Angeles=1.1.1.1:443;IPv6=[2606:4700:4700::1111]:443")
	if err != nil {
		t.Fatal(err)
	}
	if len(targets) != 2 || targets[1].Address != "[2606:4700:4700::1111]:443" {
		t.Fatalf("custom target configuration was not parsed: %#v", targets)
	}
}

func TestParseProbeTargetsRejectsInvalidInput(t *testing.T) {
	for _, input := range []string{
		"CT=127.0.0.1:53;CT=1.1.1.1:443",
		"CT=example.com",
		"CT=example.com:99999",
		"=example.com:443",
	} {
		if _, err := parseProbeTargets(input); err == nil {
			t.Errorf("expected invalid target string %q to fail", input)
		}
	}
}

func TestPublicRouteAddressFilter(t *testing.T) {
	cases := []struct {
		value string
		want  bool
	}{
		{"8.8.8.8", true},
		{"203.0.113.10", false},
		{"192.168.1.2", false},
		{"10.0.0.1", false},
		{"127.0.0.1", false},
		{"100.64.0.1", false},
		{"::1", false},
		{"2001:db8::1", false},
	}
	for _, tc := range cases {
		if got := isPublicRoutedIP(net.ParseIP(tc.value)); got != tc.want {
			t.Errorf("isPublicRoutedIP(%s) = %v, want %v", tc.value, got, tc.want)
		}
	}
}

func TestCoreProcesses(t *testing.T) {
	proc := t.TempDir()
	writeProc := func(pid, comm, state string) {
		t.Helper()
		dir := filepath.Join(proc, pid)
		if err := os.MkdirAll(dir, 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(filepath.Join(dir, "comm"), []byte(comm+"\n"), 0644); err != nil {
			t.Fatal(err)
		}
		stat := pid + " (" + comm + ") " + state + " 1 2 3"
		if err := os.WriteFile(filepath.Join(dir, "stat"), []byte(stat), 0644); err != nil {
			t.Fatal(err)
		}
	}
	writeProc("101", "sing-box", "S")
	writeProc("102", "xray", "Z")
	writeProc("103", "sshd", "S")
	writeProc("104", "xray-core", "R")
	if err := os.MkdirAll(filepath.Join(proc, "net"), 0755); err != nil {
		t.Fatal(err)
	}
	singBox, xray, known := coreProcesses(proc)
	if !known || !singBox || !xray {
		t.Fatalf("coreProcesses = singBox %v, xray %v, known %v; want true, true, true", singBox, xray, known)
	}

	// A zombie-only xray does not count as running.
	proc2 := t.TempDir()
	dir := filepath.Join(proc2, "201")
	if err := os.MkdirAll(dir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "comm"), []byte("xray\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "stat"), []byte("201 (xray) Z 1 2 3"), 0644); err != nil {
		t.Fatal(err)
	}
	singBox, xray, known = coreProcesses(proc2)
	if !known || singBox || xray {
		t.Fatalf("zombie coreProcesses = singBox %v, xray %v, known %v; want false, false, true", singBox, xray, known)
	}

	if _, _, known = coreProcesses(filepath.Join(proc, "missing")); known {
		t.Fatal("missing proc root must report known=false")
	}

	// aegis-x renames the Xray binary to aegis-xray; it still counts.
	proc3 := t.TempDir()
	dir3 := filepath.Join(proc3, "301")
	if err := os.MkdirAll(dir3, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir3, "comm"), []byte("aegis-xray\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir3, "stat"), []byte("301 (aegis-xray) S 1 2 3"), 0644); err != nil {
		t.Fatal(err)
	}
	singBox, xray, known = coreProcesses(proc3)
	if !known || singBox || !xray {
		t.Fatalf("aegis-xray coreProcesses = singBox %v, xray %v, known %v; want false, true, true", singBox, xray, known)
	}

	// Renamed and truncated core names still count; lookalikes do not.
	for _, tc := range []struct {
		name    string
		singBox bool
		xray    bool
	}{
		{"sing-box", true, false},
		{"singbox", true, false},
		{"my-sing-box", true, false},
		{"sing-box-linux-", true, false}, // comm truncated to 15 bytes
		{"xray", false, true},
		{"xray-core", false, true},
		{"aegis-xray", false, true},
		{"xray-linux-amd6", false, true}, // comm truncated to 15 bytes
		{"maxray", false, false},
		{"sshd", false, false},
		{"sing", false, false},
	} {
		sb, xr := coreNameKind(tc.name)
		if sb != tc.singBox || xr != tc.xray {
			t.Errorf("coreNameKind(%q) = singBox %v, xray %v; want %v, %v", tc.name, sb, xr, tc.singBox, tc.xray)
		}
	}

	// A process whose comm hides the core name is still found via argv[0].
	proc4 := t.TempDir()
	dir4 := filepath.Join(proc4, "401")
	if err := os.MkdirAll(dir4, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir4, "comm"), []byte("core\n"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir4, "stat"), []byte("401 (core) S 1 2 3"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir4, "cmdline"), []byte("/usr/local/bin/aegis-xray\x00run\x00-c\x00/etc/aegis-x/config.json\x00"), 0644); err != nil {
		t.Fatal(err)
	}
	singBox, xray, known = coreProcesses(proc4)
	if !known || singBox || !xray {
		t.Fatalf("argv0 fallback coreProcesses = singBox %v, xray %v, known %v; want false, true, true", singBox, xray, known)
	}
}

func TestSaturatingSub(t *testing.T) {
	if got := saturatingSub(10, 3); got != 7 {
		t.Errorf("saturatingSub(10, 3) = %d, want 7", got)
	}
	if got := saturatingSub(3, 10); got != 0 {
		t.Errorf("saturatingSub(3, 10) = %d, want 0", got)
	}
	if got := saturatingSub(5, 5); got != 0 {
		t.Errorf("saturatingSub(5, 5) = %d, want 0", got)
	}
}
