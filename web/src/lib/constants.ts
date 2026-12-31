import type { AcademicStream, BuilderRole, SquadCategory } from "./types";

export const MAX_SKILLS = 5;

export const COLLEGE_GROUPS: { label: string; colleges: readonly string[] }[] = [
  {
    label: "GGSIPU & Affiliated Colleges",
    colleges: [
      "USICT / GGSIPU Main Campus (Dwarka)",
      "MAIT (Maharaja Agrasen Institute of Technology)",
      "MSIT (Maharaja Surajmal Institute of Technology)",
      "MSI (Maharaja Surajmal Institute)",
      "VIPS (Vivekananda Institute of Professional Studies)",
      "BPIT (Bhagwan Parshuram Institute of Technology)",
      "BVCOE (Bharati Vidyapeeth's College of Engineering)",
      "ADGIPS / ADGITM (Dr. Akhilesh Das Gupta Institute)",
      "GTBIT (Guru Tegh Bahadur Institute of Technology)",
      "MAIMS (Maharaja Agrasen Institute of Management Studies)",
      "JIMS Rohini (GGSIPU)",
      "JIMS Vasant Kunj (GGSIPU)",
      "IITM / IINTM Janakpuri (GGSIPU)",
      "RDIAS (Rukmini Devi Institute, GGSIPU)",
      "TIPS (Trinity Institute, GGSIPU)",
      "FIMT (Fairfield Institute, GGSIPU)",
      "HMRITM (GGSIPU)",
      "DTC (Delhi Technical Campus, GGSIPU)",
      "Other GGSIPU Affiliated College",
    ],
  },
  {
    label: "Delhi University (DU) Colleges",
    colleges: [
      "SRCC (Shri Ram College of Commerce, DU)",
      "St. Stephen's College (DU)",
      "Hindu College (DU)",
      "Hansraj College (DU)",
      "Miranda House (DU)",
      "LSR (Lady Shri Ram College, DU)",
      "Kirori Mal College (KMC, DU)",
      "Ramjas College (DU)",
      "Sri Venkateswara College (Venky, DU)",
      "SSCBS (Shaheed Sukhdev College, DU)",
      "Gargi College (DU)",
      "ARSD College (DU)",
      "SGTB Khalsa College (DU)",
      "IPCW (Indraprastha College for Women, DU)",
      "SBSC (Shaheed Bhagat Singh College, DU)",
      "DCAC (Delhi College of Arts & Commerce, DU)",
      "Other Delhi University (DU) College",
    ],
  },
  {
    label: "Other Delhi-NCR Colleges",
    colleges: [
      "DTU (Delhi Technological University)",
      "NSUT (Netaji Subhas University of Technology)",
      "IIIT Delhi",
      "IIT Delhi",
      "IGDTUW",
      "Jamia Millia Islamia",
      "Amity University Noida",
      "Ashoka University",
      "Shiv Nadar University",
      "Other Delhi-NCR College",
    ],
  },
];

export const DELHI_COLLEGES: string[] = COLLEGE_GROUPS.flatMap((g) => [...g.colleges]);

export function isValidLinkedInUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^(https?:\/\/)?(www\.)?linkedin\.com\/(in|pub)\/[^\s/]+/i.test(trimmed);
}

export function isProfileComplete(
  profile: { college?: string | null; linkedin_url?: string | null; skills?: string[] | null } | null | undefined
): boolean {
  if (!profile) return false;
  const hasCollege = Boolean(profile.college && profile.college.trim().length > 0);
  const hasLinkedIn = isValidLinkedInUrl(profile.linkedin_url);
  const skillCount = Array.isArray(profile.skills) ? profile.skills.filter(Boolean).length : 0;
  return hasCollege && hasLinkedIn && skillCount >= 1 && skillCount <= MAX_SKILLS;
}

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

export const OPEN_TO_OPTIONS: string[] = [
  "Case Competitions",
  "Hackathons",
  "Startup Co-founder",
  "Campus Friends & Projects",
  "Campus Fests & Societies",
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
  "Campus Fests & Societies",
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
