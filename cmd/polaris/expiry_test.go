package main

import (
	"testing"
	"time"

	"github.com/VeloxSpace/polaris/internal/store"
)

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

	// The yearly rollover must land on the nearest future date, not overshoot.
	node, _ := st.Node("roll-yearly")
	rolled, _ := time.Parse("2006-01-02", node.ExpiryDate)
	if !rolled.AddDate(-1, 0, 0).Before(today) {
		t.Fatalf("yearly expiry rolled too far: %q", node.ExpiryDate)
	}

	// A second run changes nothing: the rollover is idempotent.
	app.rolloverExpiredNodes()
	node, _ = st.Node("roll-yearly")
	if node.ExpiryDate != rolled.Format("2006-01-02") {
		t.Fatalf("second rollover changed the date: %q", node.ExpiryDate)
	}
}
