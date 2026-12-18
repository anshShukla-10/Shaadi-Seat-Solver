package main

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"os"

	"shaadi-seating-solver/backend/internal/model"
)

const (
	totalGuests    = 400
	tableCount     = 40
	feudPairCount  = 12
	wheelchairSeat = 8
)

var firstNames = []string{
	"Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
	"Krishna", "Ishaan", "Shaurya", "Atharv", "Advik", "Pranav", "Dhruv", "Kabir",
	"Rudra", "Aryan", "Dev", "Rohan", "Karan", "Rahul", "Amit", "Vikram",
	"Ananya", "Diya", "Aadhya", "Saanvi", "Pari", "Anika", "Navya", "Myra",
	"Aaradhya", "Ira", "Riya", "Sneha", "Priya", "Neha", "Pooja", "Kavya",
	"Meera", "Ishita", "Nisha", "Tara", "Zara", "Kiara", "Aditi", "Shreya",
	"Rajesh", "Sunita", "Manoj", "Kavita", "Sanjay", "Rekha", "Deepak", "Anjali",
	"Harish", "Lakshmi", "Ramesh", "Geeta",
}

var surnames = []string{
	"Sharma", "Verma", "Gupta", "Agarwal", "Mehta", "Shah", "Patel", "Iyer",
	"Nair", "Reddy", "Rao", "Naidu", "Singh", "Kaur", "Malhotra", "Kapoor",
	"Chopra", "Bhatia", "Sethi", "Joshi", "Desai", "Kulkarni", "Pillai", "Menon",
	"Chauhan", "Rathore", "Mishra", "Tiwari", "Pandey", "Bansal",
}

func main() {
	state := generateWeddingState()

	enc := json.NewEncoder(os.Stdout)
	enc.SetIndent("", "  ")
	enc.SetEscapeHTML(false)
	if err := enc.Encode(state); err != nil {
		fmt.Fprintln(os.Stderr, "encode seed:", err)
		os.Exit(1)
	}
}

// generateWeddingState builds the deterministic 400-guest / 40-table winter
// wedding used by the demo. It is pure and reproducible so tests can validate
// the same data that ships in data/wedding_seed.json.
func generateWeddingState() model.WeddingState {
	rng := rand.New(rand.NewSource(42))

	tables := generateTables()
	guests, familyMembers := generateGuests(rng)
	assignWheelchairs(rng, guests)

	feuds := assignFeuds(rng, guests)
	constraints := generateConstraints(guests, familyMembers, feuds)

	return model.WeddingState{
		Meta: model.Meta{
			Title:  "Sharma-Verma Winter Wedding",
			Couple: "Aarav Sharma & Priya Verma",
			Date:   "2026-12-19",
			Venue:  "The Snowfall Pavilion, Jaipur",
		},
		Guests:      guests,
		Tables:      tables,
		Constraints: constraints,
	}
}

func generateTables() []model.Table {
	capacityPattern := []int{10, 12, 9, 11, 10, 12, 8, 11}

	tables := make([]model.Table, 0, tableCount)
	accessibleCount := 0
	stageViewCount := 0

	for i := 1; i <= tableCount; i++ {
		zone := model.ZoneNeutral
		switch {
		case i <= 18:
			zone = model.ZoneWarm
		case i <= 26:
			zone = model.ZoneDraught
		}

		accessible := false
		if zone != model.ZoneDraught && accessibleCount < 10 && i%3 == 1 {
			accessible = true
			accessibleCount++
		}

		stageView := false
		if stageViewCount < 12 && (i%3 == 2 || i == 40) {
			stageView = true
			stageViewCount++
		}

		tables = append(tables, model.Table{
			ID:                   fmt.Sprintf("T%02d", i),
			Name:                 fmt.Sprintf("Table %02d", i),
			Capacity:             capacityPattern[(i-1)%len(capacityPattern)],
			Zone:                 zone,
			WheelchairAccessible: accessible,
			StageView:            stageView,
			Heater:               zone == model.ZoneWarm,
		})
	}

	return tables
}

func generateGuests(rng *rand.Rand) ([]model.Guest, map[string][]string) {
	familySizes := buildFamilySizes(rng)
	guests := make([]model.Guest, 0, totalGuests)
	familyMembers := make(map[string][]string, len(familySizes))

	guestNumber := 1
	for familyIndex, size := range familySizes {
		familyID := fmt.Sprintf("F%03d", familyIndex+1)
		surname := surnames[familyIndex%len(surnames)]

		for member := 0; member < size; member++ {
			firstName := firstNames[(guestNumber*7+familyIndex*3)%len(firstNames)]

			age := randomAge(rng)
			if size == 1 && age < 18 {
				age = 22 + rng.Intn(43)
			}

			guest := model.Guest{
				ID:       fmt.Sprintf("G%03d", guestNumber),
				Name:     fmt.Sprintf("%s %s", firstName, surname),
				FamilyID: familyID,
				Age:      age,
				Elderly:  age >= 65,
			}
			if guest.Elderly {
				guest.Notes = "Prefers a warm table away from doors"
			}

			guests = append(guests, guest)
			familyMembers[familyID] = append(familyMembers[familyID], guest.ID)
			guestNumber++
		}
	}

	return guests, familyMembers
}

func buildFamilySizes(rng *rand.Rand) []int {
	const familyCount = 60

	sizes := make([]int, 0, familyCount)
	remaining := totalGuests

	for family := 0; family < familyCount; family++ {
		familiesLeft := familyCount - family
		if familiesLeft == 1 {
			sizes = append(sizes, remaining)
			break
		}

		average := remaining / familiesLeft
		size := average + rng.Intn(5) - 2
		if size < 1 {
			size = 1
		}
		if size > 12 {
			size = 12
		}
		if remaining-size < familiesLeft-1 {
			size = remaining - (familiesLeft - 1)
		}

		sizes = append(sizes, size)
		remaining -= size
	}

	return sizes
}

func randomAge(rng *rand.Rand) int {
	roll := rng.Float64()
	switch {
	case roll < 0.18:
		return 5 + rng.Intn(13) // children
	case roll < 0.33:
		return 65 + rng.Intn(24) // grandparents
	default:
		return 22 + rng.Intn(43) // adults
	}
}

func assignWheelchairs(rng *rand.Rand, guests []model.Guest) {
	assigned := 0
	for _, index := range rng.Perm(len(guests)) {
		if assigned == wheelchairSeat {
			return
		}
		if guests[index].Age < 16 {
			continue
		}

		guests[index].Wheelchair = true
		guests[index].Notes = "Requires wheelchair-accessible seating"
		assigned++
	}
}

type feudPair struct {
	a string
	b string
}

func assignFeuds(rng *rand.Rand, guests []model.Guest) []feudPair {
	order := rng.Perm(len(guests))
	used := make(map[int]bool, feudPairCount*2)
	pairs := make([]feudPair, 0, feudPairCount)

	for len(pairs) < feudPairCount {
		a := -1
		for _, index := range order {
			if !used[index] {
				a = index
				break
			}
		}
		if a < 0 {
			break
		}
		used[a] = true

		b := -1
		for _, index := range order {
			if used[index] {
				continue
			}
			if guests[index].FamilyID == guests[a].FamilyID {
				continue
			}
			b = index
			break
		}
		if b < 0 {
			continue
		}
		used[b] = true

		guests[a].Feuds = append(guests[a].Feuds, guests[b].ID)
		guests[b].Feuds = append(guests[b].Feuds, guests[a].ID)
		pairs = append(pairs, feudPair{a: guests[a].ID, b: guests[b].ID})
	}

	return pairs
}

func generateConstraints(
	guests []model.Guest,
	familyMembers map[string][]string,
	feuds []feudPair,
) []model.Constraint {
	constraints := make([]model.Constraint, 0, 256)
	nextID := 1
	add := func(kind model.ConstraintType, guestIDs []string, tableID, note string) {
		constraints = append(constraints, model.Constraint{
			ID:       fmt.Sprintf("C%03d", nextID),
			Type:     kind,
			GuestIDs: guestIDs,
			TableID:  tableID,
			Note:     note,
		})
		nextID++
	}

	for _, pair := range feuds {
		add(model.ConstraintFeud, []string{pair.a, pair.b}, "", "Feuding guests must not share a table")
	}

	for _, guest := range guests {
		if guest.Wheelchair {
			add(model.ConstraintWheelchair, []string{guest.ID}, "", "Needs wheelchair-accessible table")
		}
	}

	for _, guest := range guests {
		if guest.Elderly {
			add(model.ConstraintElderlyDraught, []string{guest.ID}, "", "Elderly guest should avoid draught/door zone")
		}
	}

	for familyID := 1; familyID <= len(familyMembers); familyID++ {
		id := fmt.Sprintf("F%03d", familyID)
		members := familyMembers[id]
		if len(members) > 1 {
			add(model.ConstraintFamilyTogether, members, "", "Family unit should stay together")
		}
	}

	seenStageView := make(map[string]bool, 8)
	for i := 0; i < len(guests) && len(seenStageView) < 8; i += 47 {
		guest := guests[i]
		if seenStageView[guest.ID] {
			continue
		}
		seenStageView[guest.ID] = true
		add(model.ConstraintStageView, []string{guest.ID}, "", "VIP guest requested stage view")
	}

	reservedFamilies := []string{"F001", "F007", "F013", "F021"}
	reservedTables := []string{"T01", "T05", "T10", "T15"}
	for i, familyID := range reservedFamilies {
		if members := familyMembers[familyID]; len(members) > 0 {
			add(model.ConstraintReservedTable, members, reservedTables[i], "Family table reserved by host")
		}
	}

	return constraints
}
