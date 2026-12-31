import type { AcademicStream, BuilderRole, OpenToTag, SquadCategory } from "./types";

export const DELHI_COLLEGES = [
  "SRCC (Shri Ram College of Commerce)",
  "St. Stephen's College, DU",
  "Hindu College, DU",
  "Hansraj College, DU",
  "Miranda House, DU",
  "LSR (Lady Shri Ram College), DU",
  "Kirori Mal College (KMC), DU",
  "Ramjas College, DU",
  "Sri Venkateswara College (Venky), DU",
  "SSCBS (Shaheed Sukhdev College), DU",
  "Gargi College, DU",
  "ARSD College, DU",
  "SGTB Khalsa College, DU",
  "Other DU North / South Campus",
  "DTU (Delhi Technological University)",
  "NSUT (Netaji Subhas University of Technology)",
  "IIIT Delhi",
  "IIT Delhi",
  "IGDTUW",
  "GGSIPU (IP University)",
  "Jamia Millia Islamia",
  "Amity University Noida",
  "Ashoka University",
  "Other Delhi-NCR College",
] as const;

export const ACADEMIC_STREAMS: AcademicStream[] = [
  "Commerce & Finance",
  "Arts & Humanities",
  "Economics & Policy",
  "Tech & Engineering",
  "Management (BMS/BBA)",
  "Science & Math",
  "Design & Media",
  "Law",
];

export const BUILDER_ROLES: BuilderRole[] = [
  "Strategy & Case Comps",
  "Finance & Markets",
  "Marketing & Brand",
  "Content, Writing & Debate",
  "Design & Creative",
  "Video & Filmmaking",
  "Event & Society Ops",
  "Full-Stack / Coding",
  "AI / Data & Analytics",
  "Startup Operations",
];

export const OPEN_TO_OPTIONS: OpenToTag[] = [
  "Case Competitions",
  "Hackathons",
  "Startup Co-founder",
  "Campus Friends & Projects",
  "DU Fests & Societies",
  "Research & Study Buddy",
  "Content / Reel Partner",
  "Freelance / Side Gigs",
];

export const POPULAR_SKILLS = [
  "Case Competitions",
  "Excel & Financial Modeling",
  "Pitch Decks & PPT",
  "Public Speaking & Debate",
  "Canva & Graphic Design",
  "UI/UX & Figma",
  "Marketing & Growth",
  "Content & Copywriting",
  "Video Editing / Reels",
  "Market Research",
  "Economics & Policy",
  "Event Management",
  "Photography",
  "Python / Data Analysis",
  "React / Next.js",
  "AI Tools & Prompting",
  "Legal Research / MUNs",
  "SQL / Databases",
] as const;

export const CAMPUS_INTERESTS = [
  "Startups & E-Cell",
  "Case Comps & Consulting",
  "Hackathons",
  "DU Fests & Societies",
  "Finance & Investing",
  "Debating & MUNs",
  "Filmmaking & Photography",
  "Design & Fashion",
  "Music & Jamming",
  "Campus Cafes & Hangouts",
  "Psychology & Literature",
  "Books & Podcasts",
  "Fitness & Sports",
  "Travel & Exploration",
] as const;

export const SQUAD_CATEGORIES: SquadCategory[] = [
  "Case Competition",
  "Hackathon",
  "Startup",
  "Side Project",
  "College Fest",
];

export const MARKETPLACE_CATEGORIES = [
  "Textbooks & Notes",
  "Electronics & Gadgets",
  "Cycles & Mobility",
  "Lab Gear & Calculators",
  "Hostel & Room Gear",
  "Clothing & Apparel",
  "Other",
] as const;

export const PRODUCT_CONDITIONS = [
  "New",
  "Like New",
  "Good",
  "Fair",
  "Poor",
] as const;

export function parseStringArray(raw: string | string[] | null | undefined): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter(Boolean).map(String);
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.filter(Boolean).map(String);
  } catch {
    // plain comma-separated fallback
  }
  return String(raw)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
