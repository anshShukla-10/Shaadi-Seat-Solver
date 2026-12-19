import type {
  Constraint,
  Guest,
  Table,
  WeddingState,
  Zone,
} from "./types";

const TOTAL_GUESTS = 400;
const TABLE_COUNT = 42;
const FAMILY_COUNT = 60;
const WHEELCHAIR_COUNT = 8;
const FEUD_PAIR_COUNT = 6;

const FIRST_NAMES = [
  "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
  "Krishna", "Ishaan", "Shaurya", "Atharv", "Advik", "Pranav", "Dhruv", "Kabir",
  "Rudra", "Aryan", "Dev", "Rohan", "Karan", "Rahul", "Amit", "Vikram",
  "Ananya", "Diya", "Aadhya", "Saanvi", "Pari", "Anika", "Navya", "Myra",
  "Aaradhya", "Ira", "Riya", "Sneha", "Priya", "Neha", "Pooja", "Kavya",
  "Meera", "Ishita", "Nisha", "Tara", "Zara", "Kiara", "Aditi", "Shreya",
  "Rajesh", "Sunita", "Manoj", "Kavita", "Sanjay", "Rekha", "Deepak", "Anjali",
  "Harish", "Lakshmi", "Ramesh", "Geeta",
];

const SURNAMES = [
  "Sharma", "Verma", "Gupta", "Agarwal", "Mehta", "Shah", "Patel", "Iyer",
  "Nair", "Reddy", "Rao", "Naidu", "Singh", "Kaur", "Malhotra", "Kapoor",
  "Chopra", "Bhatia", "Sethi", "Joshi", "Desai", "Kulkarni", "Pillai", "Menon",
  "Chauhan", "Rathore", "Mishra", "Tiwari", "Pandey", "Bansal",
];

const TABLE_CAPACITY_PATTERN = [10, 10, 10, 10, 10, 10, 9, 10];

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildTables(): Table[] {
  const tables: Table[] = [];
  let stageViewCount = 0;
  const accessibleTables = new Set(["T01", "T17"]);

  for (let i = 1; i <= TABLE_COUNT; i++) {
    let zone: Zone = "neutral";
    if (i <= 18) {
      zone = "warm";
    } else if (i <= 26) {
      zone = "draught";
    }

    const tableId = `T${String(i).padStart(2, "0")}`;
    const wheelchairAccessible = accessibleTables.has(tableId);

    const stageView = stageViewCount < 12 && (i % 3 === 2 || i === 40);
    if (stageView) {
      stageViewCount++;
    }

    tables.push({
      id: `T${String(i).padStart(2, "0")}`,
      name: `Table ${String(i).padStart(2, "0")}`,
      capacity: TABLE_CAPACITY_PATTERN[(i - 1) % TABLE_CAPACITY_PATTERN.length],
      zone,
      wheelchairAccessible,
      stageView,
      heater: zone === "warm",
    });
  }

  return tables;
}

function buildFamilySizes(rng: () => number): number[] {
  const sizes: number[] = [];
  let remaining = TOTAL_GUESTS;

  for (let family = 0; family < FAMILY_COUNT; family++) {
    const familiesLeft = FAMILY_COUNT - family;
    if (familiesLeft === 1) {
      sizes.push(remaining);
      break;
    }

    const average = Math.floor(remaining / familiesLeft);
    let size = average + randInt(rng, -2, 2);
    if (size < 1) size = 1;
    if (size > 12) size = 12;
    if (remaining - size < familiesLeft - 1) {
      size = remaining - (familiesLeft - 1);
    }

    sizes.push(size);
    remaining -= size;
  }

  return sizes;
}

function randomAge(rng: () => number): number {
  const roll = rng();
  if (roll < 0.18) return randInt(rng, 5, 17);
  if (roll < 0.33) return randInt(rng, 65, 88);
  return randInt(rng, 22, 64);
}

interface GeneratedGuests {
  guests: Guest[];
  familyMembers: Map<string, string[]>;
}

function buildGuests(rng: () => number): GeneratedGuests {
  const familySizes = buildFamilySizes(rng);
  const guests: Guest[] = [];
  const familyMembers = new Map<string, string[]>();
  let guestNumber = 1;

  familySizes.forEach((size, familyIndex) => {
    const familyId = `F${String(familyIndex + 1).padStart(3, "0")}`;
    const surname = SURNAMES[familyIndex % SURNAMES.length];
    const members: string[] = [];

    for (let member = 0; member < size; member++) {
      const firstName =
        FIRST_NAMES[(guestNumber * 7 + familyIndex * 3) % FIRST_NAMES.length];
      let age = randomAge(rng);
      if (size === 1 && age < 18) {
        age = randInt(rng, 22, 64);
      }

      const guest: Guest = {
        id: `G${String(guestNumber).padStart(3, "0")}`,
        name: `${firstName} ${surname}`,
        familyId,
        age,
        elderly: age >= 65,
        wheelchair: false,
      };
      if (guest.elderly) {
        guest.notes = "Prefers a warm table away from doors";
      }

      guests.push(guest);
      members.push(guest.id);
      guestNumber++;
    }

    familyMembers.set(familyId, members);
  });

  return { guests, familyMembers };
}

function assignWheelchairs(rng: () => number, guests: Guest[]): void {
  const eligible = shuffle(
    guests
      .map((guest, index) => ({ guest, index }))
      .filter(({ guest }) => guest.age >= 16),
    rng,
  );

  for (const { guest } of eligible.slice(0, WHEELCHAIR_COUNT)) {
    guest.wheelchair = true;
    guest.notes = "Requires wheelchair-accessible seating";
  }
}

function assignFeuds(
  rng: () => number,
  guests: Guest[],
): Array<[string, string]> {
  const used = new Set<string>();
  const pairs: Array<[string, string]> = [];
  const eligible = shuffle(
    guests.filter((guest) => guest.age >= 40),
    rng,
  );

  for (const guest of eligible) {
    if (pairs.length >= FEUD_PAIR_COUNT) break;
    if (used.has(guest.id)) continue;

    const rival = eligible.find(
      (candidate) =>
        !used.has(candidate.id) &&
        candidate.id !== guest.id &&
        candidate.familyId !== guest.familyId,
    );
    if (!rival) continue;

    used.add(guest.id);
    used.add(rival.id);
    guest.feuds = [...(guest.feuds ?? []), rival.id];
    rival.feuds = [...(rival.feuds ?? []), guest.id];

    if (guest.age >= 45) {
      guest.notes = "Feuding uncle — keep away from rival family elder";
    }
    if (rival.age >= 45) {
      rival.notes = "Feuding uncle — keep away from rival family elder";
    }

    pairs.push([guest.id, rival.id]);
  }

  return pairs;
}

function buildConstraints(
  guests: Guest[],
  familyMembers: Map<string, string[]>,
  feudPairs: Array<[string, string]>,
  tables: Table[],
): Constraint[] {
  const constraints: Constraint[] = [];
  let nextId = 1;

  const add = (
    type: Constraint["type"],
    guestIds: string[],
    tableId: string | undefined,
    note: string,
  ) => {
    constraints.push({
      id: `C${String(nextId).padStart(3, "0")}`,
      type,
      guestIds,
      tableId,
      note,
    });
    nextId++;
  };

  for (const [a, b] of feudPairs) {
    add("feud", [a, b], undefined, "Feuding guests must not share a table");
  }

  for (const guest of guests) {
    if (guest.wheelchair) {
      add(
        "wheelchair",
        [guest.id],
        undefined,
        "Needs wheelchair-accessible table",
      );
    }
  }

  for (const guest of guests) {
    if (guest.elderly) {
      add(
        "elderly_draught",
        [guest.id],
        undefined,
        "Elderly guest should avoid draught/door zone",
      );
    }
  }

  for (const [familyId, members] of familyMembers) {
    if (members.length > 1) {
      add(
        "family_together",
        members,
        undefined,
        `Family ${familyId} should stay together`,
      );
    }
  }

  for (let i = 0; i < guests.length && i < 400; i += 47) {
    const guest = guests[i];
    add("stage_view", [guest.id], undefined, "VIP guest requested stage view");
  }

  const reservedTableIds = ["T01", "T05", "T10", "T15"];
  const usedFamilies = new Set<string>();
  for (const tableId of reservedTableIds) {
    const table = tables.find((candidate) => candidate.id === tableId);
    if (!table) continue;
    const entry = [...familyMembers.entries()].find(
      ([familyId, members]) =>
        !usedFamilies.has(familyId) &&
        members.length > 1 &&
        members.length <= table.capacity,
    );
    if (!entry) continue;
    const [familyId, members] = entry;
    usedFamilies.add(familyId);
    add(
      "reserved_table",
      members,
      tableId,
      `Family ${familyId} table reserved by host`,
    );
  }

  return constraints;
}

export function createMockWedding(): WeddingState {
  const rng = mulberry32(42);
  const tables = buildTables();
  const { guests, familyMembers } = buildGuests(rng);
  assignWheelchairs(rng, guests);
  const feudPairs = assignFeuds(rng, guests);
  const constraints = buildConstraints(guests, familyMembers, feudPairs, tables);

  return {
    meta: {
      title: "Sharma-Verma Winter Wedding",
      couple: "Aarav Sharma & Priya Verma",
      date: "2026-12-19",
      venue: "The Snowfall Pavilion, Jaipur",
    },
    guests,
    tables,
    constraints,
  };
}

function nextNumericSuffix(items: Array<{ id: string }>): number {
  return (
    items.reduce((max, item) => {
      const match = item.id.match(/(\d+)$/);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0) + 1
  );
}

export interface LateRsvpResult {
  state: WeddingState;
  newGuests: Guest[];
}

export function createLateRsvp(state: WeddingState): LateRsvpResult {
  const nextGuestNumber = nextNumericSuffix(state.guests);
  const nextFamilyNumber = nextNumericSuffix(
    state.guests
      .filter((guest): guest is Guest & { familyId: string } =>
        Boolean(guest.familyId),
      )
      .map((guest) => ({ id: guest.familyId })),
  );
  const nextConstraintNumber = nextNumericSuffix(state.constraints);

  const newFamilies: Array<{
    surname: string;
    members: Array<{ name: string; age: number; wheelchair?: boolean; notes?: string }>;
  }> = [
    {
      surname: "Deshpande",
      members: [
        { name: "Nikhil Deshpande", age: 34 },
        { name: "Aparna Deshpande", age: 32 },
        { name: "Ira Deshpande", age: 8 },
        { name: "Reyansh Deshpande", age: 6 },
      ],
    },
    {
      surname: "Agarwal",
      members: [
        { name: "Rakesh Agarwal", age: 60 },
        { name: "Sunita Agarwal", age: 58 },
        { name: "Mahima Agarwal", age: 25 },
      ],
    },
    {
      surname: "Kulkarni",
      members: [
        {
          name: "Sameer Kulkarni",
          age: 29,
          wheelchair: true,
          notes: "Requires wheelchair-accessible seating",
        },
      ],
    },
  ];

  const newGuests: Guest[] = [];
  const newConstraints: Constraint[] = [];
  let guestNumber = nextGuestNumber;
  let familyNumber = nextFamilyNumber;
  let constraintNumber = nextConstraintNumber;

  const addConstraint = (
    type: Constraint["type"],
    guestIds: string[],
    note: string,
  ) => {
    newConstraints.push({
      id: `C${String(constraintNumber).padStart(3, "0")}`,
      type,
      guestIds,
      note,
    });
    constraintNumber++;
  };

  for (const family of newFamilies) {
    const familyId = `F${String(familyNumber).padStart(3, "0")}`;
    familyNumber++;
    const ids: string[] = [];

    for (const member of family.members) {
      const id = `G${String(guestNumber).padStart(3, "0")}`;
      guestNumber++;
      ids.push(id);

      newGuests.push({
        id,
        name: member.name,
        familyId,
        age: member.age,
        elderly: member.age >= 65,
        wheelchair: member.wheelchair ?? false,
        notes: member.notes,
      });
    }

    if (ids.length > 1) {
      addConstraint(
        "family_together",
        ids,
        `Late RSVP family ${familyId} should stay together`,
      );
    }

    const wheelchairGuest = newGuests.find(
      (guest) => ids.includes(guest.id) && guest.wheelchair,
    );
    if (wheelchairGuest) {
      addConstraint(
        "wheelchair",
        [wheelchairGuest.id],
        "Late RSVP wheelchair guest needs accessible seating",
      );
    }
  }

  return {
    state: {
      ...state,
      guests: [...state.guests, ...newGuests],
      constraints: [...state.constraints, ...newConstraints],
    },
    newGuests,
  };
}
