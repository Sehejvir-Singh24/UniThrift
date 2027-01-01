"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  X,
  Handshake,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Building2,
  Sparkles,
  Github,
  Linkedin,
  Globe,
  RotateCcw,
  Users,
  AlertTriangle,
  MessageSquare,
  GraduationCap,
} from "lucide-react";
import { supabase, getInitials } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { parseStringArray } from "@/lib/constants";
import type { PublicProfile } from "@/lib/types";

const STREAM_FILTERS = [
  { id: "All", label: "All Streams" },
  { id: "Commerce", label: "Commerce & Econ" },
  { id: "Arts", label: "Arts & Humanities" },
  { id: "Tech", label: "Tech & Science" },
  { id: "Management", label: "BMS / Law / Design" },
] as const;

// Optional demo deck (ONLY activated if the user explicitly clicks "Preview Delhi Campus Deck"
// when there are zero other live accounts left to swipe — never mixed into live users).
const DEMO_CAMPUS_PROFILES: PublicProfile[] = [
  {
    id: "demo-aarav",
    full_name: "Aarav Sharma",
    avatar_url: null,
    profile_photos: [],
    college: "MAIT (Maharaja Agrasen Institute of Technology)",
    stream: "Tech & Engineering",
    major: "B.Tech Computer Science",
    year_of_study: "3rd Year",
    is_verified: true,
    headline: "Full-Stack & AI builder at MAIT · Looking for business/design teammates for SIH & startup MVP",
    builder_role: "Full-Stack / Coding",
    skills: ["React / Next.js", "Python / Data Analysis", "AI Tools & Prompting", "SQL / Databases"],
    interests: ["Hackathons", "Startups & E-Cell", "Campus Fests & Societies", "Campus Cafes & Hangouts"],
    open_to: ["Hackathons", "Startup Co-founder", "Campus Friends & Projects"],
    bio: "Building fast AI & web prototypes at MAIT Rohini. Looking to team up with students across GGSIPU, DU, DTU & NSUT who rock at pitching, strategy, or UI/UX so we can ship winning hackathon apps.",
    github_url: "https://github.com/aaravsharma-dev",
    linkedin_url: "https://www.linkedin.com/in/aarav-sharma-mait",
    portfolio_url: null,
    projects: null,
    availability_status: "open",
    created_at: new Date().toISOString(),
  },
  {
    id: "demo-ananya",
    full_name: "Ananya Verma",
    avatar_url: null,
    profile_photos: [],
    college: "SRCC (Shri Ram College of Commerce, DU)",
    stream: "Commerce & Finance",
    major: "B.Com (Hons)",
    year_of_study: "2nd Year",
    is_verified: true,
    headline: "National case-comp finalist · Looking for a startup co-founder & cross-college pitch teammates",
    builder_role: "Strategy & Case Comps",
    skills: ["Case Competitions", "Excel & Financial Modeling", "Pitch Decks & PPT", "Market Research"],
    interests: ["Startups & E-Cell", "Case Comps & Consulting", "Finance & Investing", "Campus Cafes & Hangouts"],
    open_to: ["Case Competitions", "Startup Co-founder", "Campus Friends & Projects"],
    bio: "Part of the Consulting Club at SRCC. Always down to team up across Delhi campuses for case comps, E-Summit pitch decks, or brainstorming a consumer startup over iced coffee.",
    github_url: null,
    linkedin_url: "https://www.linkedin.com/in/ananya-verma-srcc",
    portfolio_url: null,
    projects: null,
    availability_status: "open",
    created_at: new Date().toISOString(),
  },
  {
    id: "demo-devika",
    full_name: "Devika Arora",
    avatar_url: null,
    profile_photos: [],
    college: "VIPS (Vivekananda Institute of Professional Studies)",
    stream: "Law",
    major: "BA LLB (Hons) & Media",
    year_of_study: "3rd Year",
    is_verified: true,
    headline: "MUN chair, moot court speaker & brand strategist at VIPS · Open to fests, debates & startup ops",
    builder_role: "Marketing & Brand",
    skills: ["Legal Research / MUNs", "Public Speaking & Debate", "Marketing & Growth", "Content & Copywriting"],
    interests: ["Debating & MUNs", "Campus Fests & Societies", "Startups & E-Cell", "Books & Podcasts"],
    open_to: ["Campus Fests & Societies", "Case Competitions", "Campus Friends & Projects"],
    bio: "Active in VIPS Pitampura debating & media societies. Love collaborating with engineering, commerce & arts folks across Delhi for national MUNs, brand case comps, and student startups.",
    github_url: null,
    linkedin_url: "https://www.linkedin.com/in/devika-arora-vips",
    portfolio_url: null,
    projects: null,
    availability_status: "open",
    created_at: new Date().toISOString(),
  },
  {
    id: "demo-meera",
    full_name: "Meera Nair",
    avatar_url: null,
    profile_photos: [],
    college: "Miranda House (DU)",
    stream: "Arts & Humanities",
    major: "BA (Hons) Psychology & English",
    year_of_study: "2nd Year",
    is_verified: true,
    headline: "Debater, brand storyteller & reels creator · Open to college fests, MUNs & creative collabs",
    builder_role: "Content, Writing & Debate",
    skills: ["Public Speaking & Debate", "Content & Copywriting", "Video Editing / Reels", "Canva & Graphic Design"],
    interests: ["Debating & MUNs", "Campus Fests & Societies", "Filmmaking & Photography", "Psychology & Literature"],
    open_to: ["Campus Fests & Societies", "Content / Reel Partner", "Campus Friends & Projects"],
    bio: "Love meeting driven friends across DU, GGSIPU & Delhi-NCR for debate tournaments, short films, brand strategy competitions, or building a student media page together.",
    github_url: null,
    linkedin_url: "https://www.linkedin.com/in/meera-nair-miranda",
    portfolio_url: "https://behance.net",
    projects: null,
    availability_status: "open",
    created_at: new Date().toISOString(),
  },
  {
    id: "demo-rohan",
    full_name: "Rohan Sethi",
    avatar_url: null,
    profile_photos: [],
    college: "MSIT (Maharaja Surajmal Institute of Technology)",
    stream: "Management (BMS/BBA)",
    major: "B.Tech IT & Product Design",
    year_of_study: "2nd Year",
    is_verified: true,
    headline: "Product designer & frontend builder at MSIT · Hunting teammates for hackathons & side projects",
    builder_role: "Design & Creative",
    skills: ["UI/UX & Figma", "React / Next.js", "Pitch Decks & PPT", "AI Tools & Prompting"],
    interests: ["Hackathons", "Design & Fashion", "Startups & E-Cell", "Music & Jamming"],
    open_to: ["Hackathons", "Startup Co-founder", "Freelance / Side Gigs"],
    bio: "Obsessed with clean UI and shipping real campus products from Janakpuri. Looking for backend coders, marketers, or campus founders from any Delhi college to build together.",
    github_url: "https://github.com/rohansethi-ui",
    linkedin_url: "https://www.linkedin.com/in/rohan-sethi-msit",
    portfolio_url: "https://dribbble.com",
    projects: null,
    availability_status: "open",
    created_at: new Date().toISOString(),
  },
  {
    id: "demo-kabir",
    full_name: "Kabir Malhotra",
    avatar_url: null,
    profile_photos: [],
    college: "DTU (Delhi Technological University)",
    stream: "Tech & Engineering",
    major: "B.Tech Software Engineering",
    year_of_study: "3rd Year",
    is_verified: true,
    headline: "DTU E-Cell & hackathon lead · Recruiting cross-stream teammates for fintech & AI competitions",
    builder_role: "Startup Operations",
    skills: ["React / Next.js", "Python / Data Analysis", "Market Research", "Event Management"],
    interests: ["Startups & E-Cell", "Hackathons", "Finance & Investing", "Fitness & Sports"],
    open_to: ["Hackathons", "Startup Co-founder", "Research & Study Buddy"],
    bio: "Love blending DTU engineering with GGSIPU & DU commerce/arts talent. Always up for national hackathons, E-Summit case comps, or co-founding a campus venture.",
    github_url: "https://github.com/kabirmalhotra-dtu",
    linkedin_url: "https://www.linkedin.com/in/kabir-malhotra-dtu",
    portfolio_url: null,
    projects: null,
    availability_status: "open",
    created_at: new Date().toISOString(),
  },
];

function isRealPhotoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const cleaned = url.trim();
  if (!cleaned) return false;
  const lower = cleaned.toLowerCase();
  if (lower.includes("dicebear.com") || lower.includes("ui-avatars.com")) return false;
  return true;
}

function getProfilePhotos(p: PublicProfile): string[] {
  const fromPhotos = parseStringArray(p.profile_photos).filter(isRealPhotoUrl);
  if (fromPhotos.length > 0) return fromPhotos;
  if (isRealPhotoUrl(p.avatar_url)) return [p.avatar_url!.trim()];
  return [];
}

function getCardGradient(seed: string): string {
  const palettes = [
    "from-indigo-600 via-violet-600 to-purple-700",
    "from-emerald-600 via-teal-600 to-cyan-700",
    "from-amber-500 via-orange-500 to-rose-500",
    "from-sky-600 via-indigo-600 to-slate-800",
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return palettes[Math.abs(hash) % palettes.length];
}

function matchesStream(p: PublicProfile, filter: string): boolean {
  if (filter === "All") return true;
  const hay = `${p.stream || ""} ${p.major || ""} ${p.builder_role || ""}`.toLowerCase();
  if (filter === "Commerce") return /commerce|b\.com|econ|finance|account|market/.test(hay);
  if (filter === "Arts") return /art|psych|english|history|pol|humanit|sociolog|debate|content|writing|journal/.test(hay);
  if (filter === "Tech") return /tech|cs|computer|coding|full-stack|ai|data|science|math|engineer|bca|mca/.test(hay);
  if (filter === "Management") return /bms|bba|mba|manage|law|llb|design|media|film|video/.test(hay);
  return true;
}

function generateCollabIcebreaker(a: PublicProfile | null, b: PublicProfile): { common: string[]; prompt: string } {
  const setA = new Set([
    ...(a?.skills || []),
    ...parseStringArray(a?.interests),
    ...(a?.open_to || []),
  ].map((s) => s.toLowerCase()));
  const bAll = [
    ...(b.skills || []),
    ...parseStringArray(b.interests),
    ...(b.open_to || []),
  ];
  const common = bAll.filter((item) => setA.has(item.toLowerCase()));
  if (common.length > 0) {
    return {
      common: common.slice(0, 3),
      prompt: `You're both into ${common.slice(0, 2).join(" & ")}! Ask what competition, project, or campus fest they're eyeing next.`,
    };
  }
  return {
    common: [],
    prompt: `Great cross-stream collab! Ask ${b.full_name?.split(" ")[0] || "them"} what project or campus idea they want to team up on this semester.`,
  };
}

export default function UniMatchSwipePage() {
  const router = useRouter();
  const { user, profile: myProfile } = useAuth();

  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [swipedIds, setSwipedIds] = useState<Set<string>>(new Set());
  const [streamFilter, setStreamFilter] = useState<string>("All");
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [schemaNotice, setSchemaNotice] = useState<string | null>(null);

  // Active card photo & swipe gesture state
  const [photoIdx, setPhotoIdx] = useState(0);
  const [exitDir, setExitDir] = useState<"left" | "right" | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartX = useRef<number | null>(null);

  // Connection modal
  const [connectedModal, setConnectedModal] = useState<{
    peer: PublicProfile;
    icebreaker: string;
    common: string[];
    isDemo?: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDeck() {
      setLoading(true);
      const { data, error } = await supabase
        .from("public_profiles")
        .select("*")
        .eq("is_verified", true)
        .order("created_at", { ascending: false })
        .limit(200);

      if (!active) return;

      if (error) {
        const msg = error.message || "";
        if (msg.includes("does not exist") || msg.includes("schema cache")) {
          setSchemaNotice(
            "Run the v2 SQL migration (supabase/migrations/20261231000000_v2_security_and_builder_unimatch.sql) in Supabase SQL Editor to enable the full Delhi campus swipe deck & connections."
          );
        }
      }

      // Show real verified students with a profile photo, prioritizing profiles
      // that have filled College, Skills, LinkedIn & Bio at the top of the deck.
      const completenessScore = (p: PublicProfile) => {
        let score = 0;
        if (p.college && p.college.trim()) score += 4;
        if (p.skills && p.skills.length > 0) score += 3;
        if (p.linkedin_url && p.linkedin_url.trim()) score += 2;
        if (p.bio && p.bio.trim()) score += 1;
        if (p.headline && p.headline.trim()) score += 1;
        return score;
      };

      const loaded = ((data || []) as PublicProfile[])
        .filter((p) => {
          if (p.id === user?.id) return false;
          if (!p.is_verified) return false;
          if (getProfilePhotos(p).length === 0) return false;
          return true;
        })
        .sort((a, b) => completenessScore(b) - completenessScore(a));

      const alreadySwiped = new Set<string>();
      if (user) {
        const { data: myLikes } = await supabase
          .from("unimatch_likes")
          .select("liked_user_id, action, created_at")
          .eq("liker_id", user.id);

        const now = Date.now();
        (myLikes || []).forEach((row: { liked_user_id: string; action: string; created_at: string }) => {
          if (row.action === "like") {
            alreadySwiped.add(row.liked_user_id);
          } else if (now - new Date(row.created_at).getTime() < 24 * 60 * 60 * 1000) {
            alreadySwiped.add(row.liked_user_id);
          }
        });
      }

      if (!active) return;
      setProfiles(loaded);
      setSwipedIds(alreadySwiped);
      setLoading(false);
    }

    loadDeck();
    return () => {
      active = false;
    };
  }, [user]);

  const activeDeck = useMemo(() => {
    const source = demoMode ? DEMO_CAMPUS_PROFILES : profiles;
    return source.filter((p) => !swipedIds.has(p.id) && matchesStream(p, streamFilter));
  }, [demoMode, profiles, swipedIds, streamFilter]);

  const currentProfile = activeDeck[0] || null;
  const photos = useMemo(() => (currentProfile ? getProfilePhotos(currentProfile) : []), [currentProfile]);

  useEffect(() => {
    setPhotoIdx(0);
  }, [currentProfile?.id]);

  const handleSwipe = useCallback(
    async (direction: "left" | "right") => {
      if (!currentProfile || exitDir) return;

      if (!demoMode && !user) {
        router.push("/auth?next=/unimatch");
        return;
      }

      const target = currentProfile;
      setExitDir(direction);
      setDragX(0);

      setTimeout(() => {
        setSwipedIds((prev) => new Set(prev).add(target.id));
        setExitDir(null);
      }, 260);

      if (demoMode) {
        if (direction === "right") {
          const ice = generateCollabIcebreaker(myProfile, target);
          setTimeout(() => {
            setConnectedModal({
              peer: target,
              icebreaker: ice.prompt,
              common: ice.common,
              isDemo: true,
            });
          }, 280);
        }
        return;
      }

      // Real Supabase swipe persistence
      const action = direction === "right" ? "like" : "pass";
      await supabase.from("unimatch_likes").upsert(
        {
          liker_id: user!.id,
          liked_user_id: target.id,
          action,
          created_at: new Date().toISOString(),
        },
        { onConflict: "liker_id,liked_user_id" }
      );

      if (action === "like") {
        const { data: reciprocal } = await supabase
          .from("unimatch_likes")
          .select("id")
          .eq("liker_id", target.id)
          .eq("liked_user_id", user!.id)
          .eq("action", "like")
          .maybeSingle();

        if (reciprocal) {
          const [u1, u2] = user!.id < target.id ? [user!.id, target.id] : [target.id, user!.id];
          const ice = generateCollabIcebreaker(myProfile, target);

          await supabase.from("unimatch_matches").upsert(
            {
              user1_id: u1,
              user2_id: u2,
              reveal_available_at: new Date().toISOString(),
              user1_unlocked: true,
              user2_unlocked: true,
              icebreaker_prompt: ice.prompt,
              common_interests: JSON.stringify(ice.common),
            },
            { onConflict: "user1_id,user2_id" }
          );

          setConnectedModal({
            peer: target,
            icebreaker: ice.prompt,
            common: ice.common,
          });
        }
      }
    },
    [currentProfile, exitDir, demoMode, user, router, myProfile]
  );

  // Keyboard shortcuts (Left = Skip, Right = Team Up)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (connectedModal) return;
      if (e.key === "ArrowLeft") handleSwipe("left");
      if (e.key === "ArrowRight") handleSwipe("right");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSwipe, connectedModal]);

  // Pointer drag handlers
  function onPointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest("button, a")) return;
    dragStartX.current = e.clientX;
    setIsDragging(true);
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!isDragging || dragStartX.current === null) return;
    setDragX(e.clientX - dragStartX.current);
  }
  function onPointerUp() {
    if (!isDragging) return;
    setIsDragging(false);
    dragStartX.current = null;
    if (dragX > 90) handleSwipe("right");
    else if (dragX < -90) handleSwipe("left");
    else setDragX(0);
  }

  const cardTransform =
    exitDir === "left"
      ? "translateX(-120%) rotate(-12deg)"
      : exitDir === "right"
      ? "translateX(120%) rotate(12deg)"
      : `translateX(${dragX}px) rotate(${dragX * 0.04}deg)`;

  const skillsList = currentProfile?.skills || [];
  const interestsList = parseStringArray(currentProfile?.interests);
  const openToList = currentProfile?.open_to || [];

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {schemaNotice && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <span>{schemaNotice}</span>
        </div>
      )}

      {/* Top Compact Filter Bar (Stream filters + Demo indicator) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {STREAM_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStreamFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                streamFilter === f.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {demoMode && (
            <button
              type="button"
              onClick={() => {
                setDemoMode(false);
                setSwipedIds(new Set());
              }}
              className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 hover:bg-amber-200"
            >
              Demo Preview · Exit
            </button>
          )}
          <span className="hidden sm:inline text-xs font-medium text-slate-400">
            Swipe ← Skip · → Team Up
          </span>
        </div>
      </div>

      {/* Main Swipe Card Stage */}
      {loading ? (
        <div className="mx-auto h-[540px] max-w-4xl animate-pulse rounded-[28px] bg-slate-200/80" />
      ) : !currentProfile ? (
        <div className="mx-auto max-w-lg rounded-[28px] border border-slate-200 bg-white p-8 sm:p-10 text-center shadow-sm">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <Handshake className="h-8 w-8" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            You&apos;re all caught up on campus!
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            No more {streamFilter === "All" ? "" : `${streamFilter} `}verified student profiles in your deck right now.
            Check Open Squads or update your profile so teammates can find you first.
          </p>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            {streamFilter !== "All" && (
              <button
                type="button"
                onClick={() => setStreamFilter("All")}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <RotateCcw className="h-4 w-4" />
                Show All Streams
              </button>
            )}
            <Link
              href="/unimatch/squads"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Users className="h-4 w-4" />
              Browse Open Squads
            </Link>
            <Link
              href="/profile"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Sparkles className="h-4 w-4" />
              Update My Profile
            </Link>
          </div>
        </div>
      ) : (
        <div className="relative mx-auto w-full select-none">
          {/* Background depth cards (matching previous discover.html stack!) */}
          {activeDeck.length > 1 && (
            <div className="pointer-events-none absolute inset-x-4 top-3 bottom-0 -z-10 translate-y-2 scale-[0.97] rounded-[28px] bg-indigo-100/80 border border-indigo-200/60" />
          )}
          {activeDeck.length > 2 && (
            <div className="pointer-events-none absolute inset-x-8 top-6 bottom-0 -z-20 translate-y-4 scale-[0.94] rounded-[28px] bg-slate-200/60" />
          )}

          {/* Active Swipe Card — Preserves Desktop 2-Col Split + Mobile Vertical Card */}
          <article
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            style={{
              transform: cardTransform,
              opacity: exitDir ? 0 : 1,
              transition: isDragging ? "none" : "transform 0.28s ease, opacity 0.25s ease",
              touchAction: "pan-y",
            }}
            className="relative grid overflow-hidden rounded-[28px] border border-slate-200/90 bg-white shadow-[0_20px_50px_rgba(49,46,129,0.12)] md:min-h-[560px] md:grid-cols-12 cursor-grab active:cursor-grabbing"
          >
            {/* Swipe Stamp Overlays */}
            {dragX > 35 && (
              <div className="pointer-events-none absolute left-5 top-5 z-30 -rotate-12 rounded-xl border-4 border-emerald-500 bg-emerald-500/90 px-4 py-1.5 text-sm font-black tracking-wider text-white shadow-lg">
                TEAM UP 🤝
              </div>
            )}
            {dragX < -35 && (
              <div className="pointer-events-none absolute right-5 top-5 z-30 rotate-12 rounded-xl border-4 border-slate-600 bg-slate-800/90 px-4 py-1.5 text-sm font-black tracking-wider text-white shadow-lg">
                SKIP
              </div>
            )}

            {/* LEFT / TOP: Portrait Photo & Campus Identity */}
            <div className="relative aspect-[4/4] md:aspect-auto md:col-span-5 overflow-hidden bg-slate-900">
              {photos.length > 0 ? (
                <img
                  src={photos[photoIdx]}
                  alt={currentProfile.full_name || "Campus Student"}
                  draggable={false}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div
                  className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${getCardGradient(
                    currentProfile.id
                  )} p-6 text-white`}
                >
                  <div className="flex h-28 w-28 items-center justify-center rounded-full bg-white/25 border-2 border-white/60 text-4xl font-bold text-white shadow-lg">
                    {getInitials(currentProfile.full_name)}
                  </div>
                  <span className="mt-4 rounded-full bg-slate-950/45 border border-white/20 px-3.5 py-1 text-xs font-semibold text-white">
                    {currentProfile.stream || currentProfile.builder_role || "Campus Student"}
                  </span>
                </div>
              )}

              {/* Photo progress bars & arrows if multiple photos */}
              {photos.length > 1 && (
                <>
                  <div className="absolute top-3 left-3 right-3 z-20 flex gap-1.5">
                    {photos.map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-1 flex-1 rounded-full ${
                          idx === photoIdx ? "bg-white" : "bg-white/40"
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((i) => (i > 0 ? i - 1 : photos.length - 1))}
                    className="absolute left-3 top-1/2 z-20 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md hover:bg-white"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                    className="absolute right-3 top-1/2 z-20 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md hover:bg-white"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}

              {/* Top pills */}
              <div className="absolute top-4 left-4 right-4 z-20 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-950/75 border border-white/20 px-3 py-1 text-[11px] font-bold text-white shadow-sm">
                  <GraduationCap className="h-3.5 w-3.5 text-amber-300" />
                  {currentProfile.stream || "Delhi Campus"}
                </span>
                {currentProfile.is_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                  </span>
                )}
              </div>

              {/* Bottom gradient overlay (especially for mobile) */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent p-5 text-white">
                <h2 className="text-2xl font-bold tracking-tight">
                  {currentProfile.full_name || "Campus Student"}
                </h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-200">
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-indigo-300" />
                  <span className="truncate">
                    {currentProfile.college || "Delhi-NCR Campus"}
                    {currentProfile.major ? ` · ${currentProfile.major}` : ""}
                    {currentProfile.year_of_study ? ` (${currentProfile.year_of_study})` : ""}
                  </span>
                </p>
              </div>
            </div>

            {/* RIGHT / BOTTOM: Skills, Interests, Goals & Swipe Actions */}
            <div className="flex flex-col justify-between p-5 sm:p-7 md:col-span-7">
              <div className="space-y-4">
                {/* Role + Headline */}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {currentProfile.builder_role && (
                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                        {currentProfile.builder_role}
                      </span>
                    )}
                    <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      Open to Connect &amp; Collaborate
                    </span>
                  </div>
                  {currentProfile.headline && (
                    <p className="mt-2.5 text-base font-bold text-slate-900 leading-snug">
                      {currentProfile.headline}
                    </p>
                  )}
                  {currentProfile.bio ? (
                    <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                      {currentProfile.bio}
                    </p>
                  ) : !currentProfile.headline ? (
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      Verified campus student{currentProfile.college ? ` at ${currentProfile.college}` : " in Delhi-NCR"}
                      {currentProfile.major ? ` studying ${currentProfile.major}` : ""}
                      {currentProfile.year_of_study ? ` (${currentProfile.year_of_study})` : ""}. Connect to team up for projects, fests, or campus collaborations!
                    </p>
                  ) : null}
                </div>

                {/* Compact Campus Details card when older v1 profile has minimal v2 fields */}
                {skillsList.length === 0 && interestsList.length === 0 && openToList.length === 0 && (
                  <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Campus</span>
                      <p className="mt-0.5 font-semibold text-slate-800">{currentProfile.college || "Delhi-NCR College"}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Course / Year</span>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        {[currentProfile.major, currentProfile.year_of_study].filter(Boolean).join(" · ") || "Verified Student"}
                      </p>
                    </div>
                  </div>
                )}

                {/* Looking For */}
                {openToList.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Looking For
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {openToList.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Skills */}
                {skillsList.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Skills &amp; Strengths
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {skillsList.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-800"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Interests */}
                {interestsList.length > 0 && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                      Campus Interests &amp; Vibes
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {interestsList.map((interest) => (
                        <span
                          key={interest}
                          className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900"
                        >
                          {interest}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Links */}
                {(currentProfile.linkedin_url || currentProfile.github_url || currentProfile.portfolio_url) && (
                  <div className="flex flex-wrap gap-3 pt-1">
                    {currentProfile.linkedin_url && (
                      <a
                        href={currentProfile.linkedin_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Linkedin className="h-3.5 w-3.5 text-sky-600" /> LinkedIn
                      </a>
                    )}
                    {currentProfile.github_url && (
                      <a
                        href={currentProfile.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Github className="h-3.5 w-3.5" /> GitHub
                      </a>
                    )}
                    {currentProfile.portfolio_url && (
                      <a
                        href={currentProfile.portfolio_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Globe className="h-3.5 w-3.5 text-emerald-600" /> Portfolio
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Tactile Swipe Buttons (Preserved from discover.html, non-dating icons!) */}
              <div className="mt-6 flex items-center justify-center gap-4 border-t border-slate-100 pt-5">
                <button
                  type="button"
                  onClick={() => handleSwipe("left")}
                  className="group flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white py-3.5 text-sm font-bold text-slate-600 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-95"
                >
                  <X className="h-5 w-5 text-slate-500 group-hover:scale-110 transition-transform" />
                  Skip
                </button>
                <button
                  type="button"
                  onClick={() => handleSwipe("right")}
                  className="group flex flex-[1.4] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 active:scale-95"
                >
                  <Handshake className="h-5 w-5 group-hover:scale-110 transition-transform" />
                  Connect / Team Up
                </button>
              </div>
            </div>
          </article>
        </div>
      )}

      {/* Mutual Connection Modal (Non-Dating) */}
      {connectedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 text-indigo-600">
              <Handshake className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-2xl font-bold text-slate-900">
              You&apos;re Connected! 🤝
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              You and <strong>{connectedModal.peer.full_name}</strong> both want to team up and connect on campus.
            </p>

            {connectedModal.common.length > 0 && (
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {connectedModal.common.map((c) => (
                  <span
                    key={c}
                    className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
                  >
                    Shared: {c}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-left text-xs text-slate-700">
              <p className="font-bold uppercase tracking-wider text-indigo-700 mb-1">
                Conversation Starter
              </p>
              <p>{connectedModal.icebreaker}</p>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConnectedModal(null)}
                className="flex-1 rounded-xl border border-slate-200 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep Swiping
              </button>
              {!connectedModal.isDemo ? (
                <Link
                  href="/unimatch/connections"
                  onClick={() => setConnectedModal(null)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <MessageSquare className="h-4 w-4" />
                  Message Now
                </Link>
              ) : (
                <Link
                  href="/profile"
                  onClick={() => setConnectedModal(null)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Set Up My Card
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
