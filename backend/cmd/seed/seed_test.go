package main

import (
	"testing"

	"shaadi-seating-solver/backend/internal/model"
)

func TestSeedIntegrity(t *testing.T) {
	state := generateWeddingState()

	if len(state.Guests) != totalGuests {
		t.Fatalf("expected %d guests, got %d", totalGuests, len(state.Guests))
	}
	if len(state.Tables) != tableCount {
		t.Fatalf("expected %d tables, got %d", tableCount, len(state.Tables))
	}

	totalSeats := 0
	tableIDs := make(map[string]bool, len(state.Tables))
	for _, table := range state.Tables {
		if table.ID == "" {
			t.Fatal("table with empty ID")
		}
		if tableIDs[table.ID] {
			t.Fatalf("duplicate table ID %q", table.ID)
		}
		tableIDs[table.ID] = true
		if table.Capacity <= 0 {
			t.Fatalf("table %q has non-positive capacity %d", table.ID, table.Capacity)
		}
		totalSeats += table.Capacity
	}
	if totalSeats < totalGuests {
		t.Fatalf("expected at least %d total seats, got %d", totalGuests, totalSeats)
	}

	guestIDs := make(map[string]bool, len(state.Guests))
	for _, guest := range state.Guests {
		if guest.ID == "" {
			t.Fatal("guest with empty ID")
		}
		if guestIDs[guest.ID] {
			t.Fatalf("duplicate guest ID %q", guest.ID)
		}
		guestIDs[guest.ID] = true
	}
	for _, guest := range state.Guests {
		for _, feudID := range guest.Feuds {
			if !guestIDs[feudID] {
				t.Fatalf("guest %q references unknown feud guest %q", guest.ID, feudID)
			}
		}
	}

	constraintIDs := make(map[string]bool, len(state.Constraints))
	for _, constraint := range state.Constraints {
		if constraint.ID == "" {
			t.Fatal("constraint with empty ID")
		}
		if constraintIDs[constraint.ID] {
			t.Fatalf("duplicate constraint ID %q", constraint.ID)
		}
		constraintIDs[constraint.ID] = true

		if len(constraint.GuestIDs) == 0 {
			t.Fatalf("constraint %q has no guest references", constraint.ID)
		}
		for _, guestID := range constraint.GuestIDs {
			if !guestIDs[guestID] {
				t.Fatalf("constraint %q references unknown guest %q", constraint.ID, guestID)
			}
		}
		if constraint.TableID != "" && !tableIDs[constraint.TableID] {
			t.Fatalf("constraint %q references unknown table %q", constraint.ID, constraint.TableID)
		}

		switch constraint.Type {
		case model.ConstraintFeud:
			if len(constraint.GuestIDs) != 2 {
				t.Fatalf("feud constraint %q should reference exactly 2 guests, got %d", constraint.ID, len(constraint.GuestIDs))
			}
		case model.ConstraintReservedTable:
			if constraint.TableID == "" {
				t.Fatalf("reserved-table constraint %q is missing a table reference", constraint.ID)
			}
		}
	}

	expectedZones := map[model.Zone]bool{
		model.ZoneWarm:    false,
		model.ZoneNeutral: false,
		model.ZoneDraught: false,
	}
	for _, table := range state.Tables {
		expectedZones[table.Zone] = true
	}
	for zone, seen := range expectedZones {
		if !seen {
			t.Fatalf("expected at least one table in zone %q", zone)
		}
	}
}
