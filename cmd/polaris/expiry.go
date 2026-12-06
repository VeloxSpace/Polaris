package main

import (
	"log"
	"time"
)

// rolloverExpiredNodes advances the expiry date of any node whose date has
// passed, by its billing cycle, until the date is today or in the future.
// Nodes without an expiry date or without a billing cycle are left alone,
// so the rollover never invents a date. The new date is saved, so the panel
// never shows a stale expiry. It is idempotent: a current or future date
// is not touched.
func (a *App) rolloverExpiredNodes() {
	today := time.Now().UTC().Truncate(24 * time.Hour)
	for _, node := range a.store.Nodes() {
		if node.ExpiryDate == "" {
			continue
		}
		if node.BillingCycle != "monthly" && node.BillingCycle != "yearly" {
			continue
		}
		expiry, err := time.Parse("2006-01-02", node.ExpiryDate)
		if err != nil {
			continue
		}
		if !expiry.Before(today) {
			continue
		}
		rolled := expiry
		for rolled.Before(today) {
			if node.BillingCycle == "monthly" {
				rolled = rolled.AddDate(0, 1, 0)
			} else {
				rolled = rolled.AddDate(1, 0, 0)
			}
		}
		newDate := rolled.Format("2006-01-02")
		if newDate == node.ExpiryDate {
			continue
		}
		if err := a.store.UpdateExpiryDate(node.NodeID, newDate); err != nil {
			log.Printf("expiry rollover failed for node %s: %v", node.NodeID, err)
		}
	}
}
