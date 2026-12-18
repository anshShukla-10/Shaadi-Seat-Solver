package model

// Zone describes the physical comfort characteristics of a table's location.
type Zone string

const (
	ZoneWarm    Zone = "warm"
	ZoneNeutral Zone = "neutral"
	ZoneDraught Zone = "draught"
)

// ConstraintType enumerates the seating rules the solver must respect.
type ConstraintType string

const (
	ConstraintFeud           ConstraintType = "feud"
	ConstraintWheelchair     ConstraintType = "wheelchair"
	ConstraintElderlyDraught ConstraintType = "elderly_draught"
	ConstraintFamilyTogether ConstraintType = "family_together"
	ConstraintStageView      ConstraintType = "stage_view"
	ConstraintReservedTable  ConstraintType = "reserved_table"
)

// Guest is a single wedding attendee.
type Guest struct {
	ID         string   `json:"id"`
	Name       string   `json:"name"`
	FamilyID   string   `json:"familyId,omitempty"`
	Age        int      `json:"age"`
	Elderly    bool     `json:"elderly"`
	Wheelchair bool     `json:"wheelchair"`
	Feuds      []string `json:"feuds,omitempty"`
	Notes      string   `json:"notes,omitempty"`
}

// Table is a single seating table in the winter tent.
type Table struct {
	ID                   string `json:"id"`
	Name                 string `json:"name"`
	Capacity             int    `json:"capacity"`
	Zone                 Zone   `json:"zone"`
	WheelchairAccessible bool   `json:"wheelchairAccessible"`
	StageView            bool   `json:"stageView"`
	Heater               bool   `json:"heater"`
}

// Constraint is a hard or soft rule attached to guests and/or a table.
type Constraint struct {
	ID       string         `json:"id"`
	Type     ConstraintType `json:"type"`
	GuestIDs []string       `json:"guestIds,omitempty"`
	TableID  string         `json:"tableId,omitempty"`
	Note     string         `json:"note,omitempty"`
}

// Meta describes the wedding being planned.
type Meta struct {
	Title  string `json:"title"`
	Couple string `json:"couple"`
	Date   string `json:"date"`
	Venue  string `json:"venue"`
}

// WeddingState is the complete solver input.
type WeddingState struct {
	Meta        Meta         `json:"meta"`
	Guests      []Guest      `json:"guests"`
	Tables      []Table      `json:"tables"`
	Constraints []Constraint `json:"constraints"`
}

// SeatAssignment places one guest at one table.
type SeatAssignment struct {
	GuestID string `json:"guestId"`
	TableID string `json:"tableId"`
}

// Plan is the solver output.
type Plan struct {
	Assignments []SeatAssignment `json:"assignments"`
	Unseated    []string         `json:"unseated,omitempty"`
	HardPenalty int              `json:"hardPenalty"`
	SoftPenalty int              `json:"softPenalty"`
	Score       int              `json:"score"`
}
