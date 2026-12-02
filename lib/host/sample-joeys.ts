// Made-up candidate Joeys for the local test Host lee@joeyco.test (supabase/seed.sql), so the
// "Finding your Joey" cards can be seen without a Match in Clarify. Never used in production.
// They vary on purpose: a long bio, a short one, team notes after "---" (already stripped, as
// publicBio() would), and one with no bio yet. Photos are drawings in public/sample-headshots;
// Daniel and Jordan have none, to show the initials.

import type { ClarifyJoey } from "@/lib/clarify/matches";

export const SAMPLE_HOST_EMAIL = "lee@joeyco.test";

export function sampleJoeysFor(email: string): ClarifyJoey[] | null {
  if (process.env.NODE_ENV === "production" || email.trim().toLowerCase() !== SAMPLE_HOST_EMAIL) return null;
  return SAMPLE_JOEYS;
}

const SAMPLE_JOEYS: ClarifyJoey[] = [
  {
    id: "sample-maya",
    name: "Maya Thompson",
    bio:
      "Maya is a second-year nursing student at Samuel Merritt University who grew up in a multigenerational home in Sacramento, where she helped care for her grandmother after a hip replacement.\n\n" +
      "She's patient, organized, and calm under pressure, and she loves to cook — her friends say her lentil soup is the best they've had. She has a clean driving record and her own car, and she's happy to help with errands, appointments, and getting dinner on the table.\n\n" +
      "Maya is looking for a quiet home near campus where she can study in the evenings and be a real help around the house.",
    school: "Samuel Merritt University, BS Nursing (2028)",
    cities: ["Oakland", "Berkeley"],
    tasks: ["Groceries, Meal Prep & Dishes", "Transportation - Driving", "Errands & Returns", "Light Housekeeping"],
    hostPreference: "Older adults",
    livingArrangement: "Live In",
    moveIn: "As soon as possible",
    photoUrl: "/sample-headshots/maya.svg",
  },
  {
    id: "sample-daniel",
    name: "Daniel Okafor",
    bio: "A graduate student in computer science at UC Berkeley who enjoys gardening, chess, and helping people get comfortable with their phones and computers.",
    school: "UC Berkeley, MS Computer Science",
    cities: ["Berkeley", "Albany", "El Cerrito"],
    tasks: ["Digital/Tech Support", "Home Upkeep", "Hobbies & Interest Participation"],
    hostPreference: "Both",
    livingArrangement: "Live In",
    moveIn: "Within 6 months",
    photoUrl: null,
  },
  {
    id: "sample-sofia",
    name: "Sofía Ramírez",
    bio:
      "Sofía is studying early childhood education and has three years of experience as a nanny for two families in San Francisco. She speaks English and Spanish, loves dogs, and is an early riser who is happy to handle school drop-offs.",
    school: "San Francisco State University, BA Child & Adolescent Development",
    cities: ["San Francisco", "Daly City"],
    tasks: ["Babysitting", "Pet Care", "Transportation - Driving", "Light Housekeeping"],
    hostPreference: "Families with children",
    livingArrangement: "Live In",
    moveIn: "Within 6 months",
    photoUrl: "/sample-headshots/sofia.svg",
  },
  {
    id: "sample-jordan",
    name: "Jordan Lee",
    bio: null,
    school: "Laney College",
    cities: ["Oakland"],
    tasks: ["Errands & Returns", "Pet Care"],
    hostPreference: null,
    livingArrangement: null,
    moveIn: null,
    photoUrl: null,
  },
];
