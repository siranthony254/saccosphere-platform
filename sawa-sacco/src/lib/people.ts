export type Person = { slug: string; name: string; role: string };
export type Group = { id: string; title: string; blurb: string; people: Person[] };

const p = (name: string, role: string): Person => ({
  slug: name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, ""),
  name,
  role,
});

export const leadership: Group[] = [
  {
    id: "board",
    title: "Board of Directors, Sawa Credit Sacco",
    blurb:
      "Elected by members to set direction, protect members' savings and run the Sacco's savings and credit services.",
    people: [
      p("Paul Kigame", "Chairman"),
      p("Joy Omondi", "Vice Chairman"),
      p("Anthony Mwikia", "Hon. Secretary"),
      p("Edward Okabi", "Treasurer"),
      p("Geoffrey Ngei", "Chair, Credit Committee"),
      p("Peter Mbire", "Education Secretary"),
      p("Cyndi Rotich", "Member, Credit Committee"),
      p("Sammy Tuei", "Credit Secretary"),
      p("Dominic Mbugua", "Member, Education Committee"),
    ],
  },
  {
    id: "supervisory",
    title: "Supervisory Committee, Sawa Credit Sacco",
    blurb: "Independent oversight of the Sacco's management, records and controls.",
    people: [
      p("John Kodonde", "Chairman"),
      p("Bernard Nyambu", "Secretary"),
      p("Paul Mwago", "Member"),
    ],
  },
  {
    id: "housing",
    title: "Board of Directors, Sawa Housing",
    blurb: "Leads Sawa Housing, the housing arm for members' land and property projects.",
    people: [
      p("Anthony Mwikia", "Chairman"),
      p("Geoffrey Ngei", "Vice Chairman"),
      p("Elphas Bor", "Hon. Secretary"),
      p("David Akumu", "Treasurer"),
      p("Festus Masila", "Member"),
    ],
  },
  {
    id: "housing-supervisory",
    title: "Supervisory Committee, Sawa Housing",
    blurb: "Oversight for Sawa Housing.",
    people: [
      p("Joy Omondi", "Chairman"),
      p("Nashon Amimo", "Secretary"),
      p("Leah Murugu", "Member"),
    ],
  },
];
