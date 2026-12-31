export type AcademicStream =
  | "Commerce & Finance"
  | "Arts & Humanities"
  | "Economics & Policy"
  | "Tech & Engineering"
  | "Management (BMS/BBA)"
  | "Science & Math"
  | "Design & Media"
  | "Law";

export type BuilderRole =
  | "Strategy & Case Comps"
  | "Finance & Markets"
  | "Marketing & Brand"
  | "Content, Writing & Debate"
  | "Design & Creative"
  | "Video & Filmmaking"
  | "Event & Society Ops"
  | "Full-Stack / Coding"
  | "AI / Data & Analytics"
  | "Startup Operations";

export type OpenToTag =
  | "Case Competitions"
  | "Hackathons"
  | "Startup Co-founder"
  | "Campus Friends & Projects"
  | "DU Fests & Societies"
  | "Research & Study Buddy"
  | "Content / Reel Partner"
  | "Freelance / Side Gigs";

export type SquadCategory =
  | "Case Competition"
  | "Hackathon"
  | "Startup"
  | "Side Project"
  | "College Fest";

export interface BuilderProject {
  title: string;
  description: string;
  link?: string;
  tag?: string;
}

export interface PublicProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  profile_photos?: string | string[] | null;
  college: string | null;
  stream?: string | null;
  major: string | null;
  year_of_study: string | null;
  is_verified: boolean;
  headline: string | null;
  builder_role: string | null;
  skills: string[] | null;
  interests?: string | string[] | null;
  open_to: string[] | null;
  bio: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
  projects: BuilderProject[] | null;
  availability_status: string | null;
  created_at: string;
}

export interface PrivateProfile extends PublicProfile {
  email: string | null;
  college_email?: string | null;
  phone_number: string | null;
  role: string;
  enrollment_number: string | null;
  id_url: string | null;
  verification_status: string | null;
  verification_feedback: string | null;
}

export interface UniMatchConnection {
  id: string;
  user1_id: string;
  user2_id: string;
  icebreaker_prompt: string | null;
  common_interests: string | null;
  created_at: string;
  peer?: PublicProfile | null;
}

export interface Squad {
  id: string;
  creator_id: string;
  title: string;
  category: SquadCategory;
  event_name: string | null;
  description: string;
  roles_needed: string[];
  skills_needed: string[];
  team_size: number;
  college_scope: string;
  deadline: string | null;
  status: "open" | "filled" | "closed";
  is_featured: boolean;
  featured_until: string | null;
  created_at: string;
  creator?: PublicProfile | null;
}

export interface SquadApplication {
  id: string;
  squad_id: string;
  applicant_id: string;
  role_applied: string;
  pitch: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  squad?: Squad | null;
  applicant?: PublicProfile | null;
}

export interface CollabInvite {
  id: string;
  sender_id: string;
  receiver_id: string;
  squad_id: string | null;
  purpose: string;
  message: string;
  status: "pending" | "accepted" | "declined";
  created_at: string;
  sender?: PublicProfile | null;
  receiver?: PublicProfile | null;
}

export interface CollabMessage {
  id: string;
  thread_type: "invite" | "squad" | "match";
  thread_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  sender?: PublicProfile | null;
}

export interface Product {
  id: string;
  seller_id: string;
  buyer_id: string | null;
  title: string;
  description: string | null;
  price: number;
  original_price: number | null;
  category: string | null;
  condition: "New" | "Like New" | "Good" | "Fair" | "Poor" | string;
  image_url: string | null;
  image_urls: string[] | null;
  status: "Available" | "Reserved" | "Sold" | string | null;
  is_boosted: boolean | null;
  boosted_until: string | null;
  created_at: string;
  seller?: PublicProfile | null;
}

export interface ProductOffer {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  offer_amount: number;
  message: string | null;
  status: "Pending" | "Accepted" | "Rejected" | "Countered";
  created_at: string;
  product?: Product | null;
  buyer?: PublicProfile | null;
  seller?: PublicProfile | null;
}

export interface ProductMessage {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  sender?: PublicProfile | null;
}

export interface SponsoredOpportunity {
  id: string;
  sponsor_name: string;
  title: string;
  type: "Hackathon Sponsor" | "Paid Student Gig" | "PG Partner" | "Campus Deal";
  description: string;
  cta_label: string;
  cta_url: string;
  badge: string | null;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}
