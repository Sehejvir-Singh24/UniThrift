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

  // Active card photo & GPU-driven swipe gesture state/refs
  const [photoIdx, setPhotoIdx] = useState(0);
  const [isSwipingOut, setIsSwipingOut] = useState(false);

  const cardRef = useRef<HTMLElement | null>(null);
  const likeStampRef = useRef<HTMLDivElement | null>(null);
  const skipStampRef = useRef<HTMLDivElement | null>(null);
  const nextCardRef = useRef<HTMLDivElement | null>(null);
  const isAnimatingExitRef = useRef(false);
  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    dx: 0,
    dy: 0,
    vx: 0,
    axisLock: null as null | "x" | "y",
  });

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
  const nextProfile = activeDeck[1] || null;
  const photos = useMemo(() => (currentProfile ? getProfilePhotos(currentProfile) : []), [currentProfile]);

  useEffect(() => {
    setPhotoIdx(0);
  }, [currentProfile?.id]);

  // Preload next card's primary photo so swiping feels instantaneous on mobile
  useEffect(() => {
    if (!nextProfile) return;
    const nextUrl = getProfilePhotos(nextProfile)[0];
    if (!nextUrl) return;
    const img = new window.Image();
    img.src = nextUrl;
  }, [nextProfile?.id]);

  // Non-passive touchmove guard: prevent vertical scroll ONLY when locked into a horizontal swipe
  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    function onTouchMove(e: TouchEvent) {
      if (dragRef.current.axisLock === "x") {
        e.preventDefault();
      }
    }
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      el.removeEventListener("touchmove", onTouchMove);
    };
  }, [currentProfile?.id]);

  const applyDragVisuals = useCallback((dx: number, dy: number) => {
    const card = cardRef.current;
    if (card) {
      const rot = Math.max(-18, Math.min(18, dx * 0.045));
      card.style.transform = `translate3d(${dx}px, ${dy * 0.12}px, 0) rotate(${rot}deg)`;
    }
    if (likeStampRef.current) {
      likeStampRef.current.style.opacity = String(Math.min(1, Math.max(0, (dx - 24) / 76)));
    }
    if (skipStampRef.current) {
      skipStampRef.current.style.opacity = String(Math.min(1, Math.max(0, (-dx - 24) / 76)));
    }
    if (nextCardRef.current) {
      const progress = Math.min(1, Math.abs(dx) / 140);
      const y = 8 * (1 - progress);
      const scale = 0.97 + 0.03 * progress;
      nextCardRef.current.style.transform = `translate3d(0, ${y}px, 0) scale(${scale})`;
    }
  }, []);

  const springBackCard = useCallback(() => {
    const card = cardRef.current;
    if (card) {
      card.style.transition = "transform 300ms cubic-bezier(0.34, 1.56, 0.64, 1)";
      card.style.transform = "translate3d(0, 0, 0) rotate(0deg)";
    }
    if (likeStampRef.current) {
      likeStampRef.current.style.transition = "opacity 180ms ease";
      likeStampRef.current.style.opacity = "0";
    }
    if (skipStampRef.current) {
      skipStampRef.current.style.transition = "opacity 180ms ease";
      skipStampRef.current.style.opacity = "0";
    }
    if (nextCardRef.current) {
      nextCardRef.current.style.transition = "transform 280ms ease-out";
      nextCardRef.current.style.transform = "translate3d(0, 8px, 0) scale(0.97)";
    }
  }, []);

  const handleSwipe = useCallback(
    async (direction: "left" | "right", startDx = 0, startDy = 0) => {
      if (!currentProfile || isAnimatingExitRef.current) return;

      if (!demoMode && !user) {
        springBackCard();
        router.push("/auth?next=/unimatch");
        return;
      }

      const target = currentProfile;
      isAnimatingExitRef.current = true;
      setIsSwipingOut(true);

      const dirSign = direction === "right" ? 1 : -1;
      const flyX = (typeof window !== "undefined" ? window.innerWidth : 800) + 180;
      const card = cardRef.current;
      if (card) {
        card.style.animation = "none";
        // Ensure browser starts exit from current drag position if triggered via button
        if (startDx === 0 && startDy === 0) {
          void card.offsetWidth;
        }
        card.style.transition = "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease-out";
        card.style.transform = `translate3d(${dirSign * flyX}px, ${startDy * 0.2 + 24}px, 0) rotate(${dirSign * 18}deg)`;
        card.style.opacity = "0";
      }
      if (direction === "right" && likeStampRef.current) {
        likeStampRef.current.style.transition = "opacity 120ms ease";
        likeStampRef.current.style.opacity = "1";
      }
      if (direction === "left" && skipStampRef.current) {
        skipStampRef.current.style.transition = "opacity 120ms ease";
        skipStampRef.current.style.opacity = "1";
      }
      if (nextCardRef.current) {
        nextCardRef.current.style.transition = "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)";
        nextCardRef.current.style.transform = "translate3d(0, 0, 0) scale(1)";
      }

      setTimeout(() => {
        setSwipedIds((prev) => new Set(prev).add(target.id));
        isAnimatingExitRef.current = false;
        setIsSwipingOut(false);
        if (nextCardRef.current) {
          nextCardRef.current.style.transition = "none";
          nextCardRef.current.style.transform = "translate3d(0, 8px, 0) scale(0.97)";
        }
      }, 270);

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
    [currentProfile, demoMode, user, router, myProfile, springBackCard]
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

  // Pointer drag handlers with horizontal-vs-vertical intent lock & flick velocity
  function onPointerDown(e: React.PointerEvent<HTMLElement>) {
    if (isAnimatingExitRef.current) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      dx: 0,
      dy: 0,
      vx: 0,
      axisLock: null,
    };
  }

  function onPointerMove(e: React.PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.axisLock === null) {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.15) {
        drag.axisLock = "y";
        drag.active = false;
        return;
      }
      drag.axisLock = "x";
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported or already released
      }
      if (cardRef.current) {
        cardRef.current.style.transition = "none";
        cardRef.current.style.animation = "none";
      }
      if (nextCardRef.current) nextCardRef.current.style.transition = "none";
      if (likeStampRef.current) likeStampRef.current.style.transition = "none";
      if (skipStampRef.current) skipStampRef.current.style.transition = "none";
    }

    if (drag.axisLock !== "x") return;

    const now = performance.now();
    const dt = Math.max(1, now - drag.lastTime);
    const instantVx = (e.clientX - drag.lastX) / dt;
    drag.vx = 0.65 * instantVx + 0.35 * drag.vx;
    drag.dx = dx;
    drag.dy = dy;
    drag.lastX = e.clientX;
    drag.lastTime = now;

    applyDragVisuals(dx, dy);
  }

  function finishDrag(e: React.PointerEvent<HTMLElement>, isCancel: boolean) {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const { dx, dy, vx, axisLock, pointerId } = drag;
    drag.active = false;
    drag.axisLock = null;

    try {
      e.currentTarget.releasePointerCapture?.(pointerId);
    } catch {
      // Ignore if not captured
    }

    if (axisLock !== "x") return;

    const threshold = typeof window !== "undefined" ? Math.min(95, window.innerWidth * 0.24) : 85;
    const isFlick = !isCancel && Math.abs(vx) > 0.45 && Math.abs(dx) > 32;

    if (dx > threshold || (isFlick && dx > 0 && vx > 0)) {
      handleSwipe("right", dx, dy);
    } else if (dx < -threshold || (isFlick && dx < 0 && vx < 0)) {
      handleSwipe("left", dx, dy);
    } else {
      springBackCard();
    }
  }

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
            <div
              ref={nextCardRef}
              style={{
                transform: "translate3d(0, 8px, 0) scale(0.97)",
                willChange: "transform",
              }}
              className="pointer-events-none absolute inset-x-4 top-3 bottom-0 -z-10 rounded-[28px] bg-indigo-100/80 border border-indigo-200/60"
            />
          )}
          {activeDeck.length > 2 && (
            <div className="pointer-events-none absolute inset-x-8 top-6 bottom-0 -z-20 translate-y-4 scale-[0.94] rounded-[28px] bg-slate-200/60" />
          )}

          {/* Active Swipe Card — Preserves Desktop 2-Col Split + Mobile Vertical Card */}
          <article
            key={currentProfile.id}
            ref={cardRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => finishDrag(e, false)}
            onPointerCancel={(e) => finishDrag(e, true)}
            style={{
              touchAction: "pan-y",
              willChange: "transform",
            }}
            className="relative grid overflow-hidden rounded-[28px] border border-slate-200/90 bg-white shadow-[0_20px_50px_rgba(49,46,129,0.12)] md:min-h-[560px] md:grid-cols-12 cursor-grab active:cursor-grabbing animate-[unimatch-card-enter_180ms_cubic-bezier(0.22,1,0.36,1)_both]"
          >
            {/* Swipe Stamp Overlays (always mounted, opacity driven directly by DOM refs) */}
            <div
              ref={likeStampRef}
              style={{ opacity: 0 }}
              className="pointer-events-none absolute left-5 top-5 z-30 -rotate-12 rounded-xl border-4 border-emerald-500 bg-emerald-500/90 px-4 py-1.5 text-sm font-black tracking-wider text-white shadow-lg"
            >
              TEAM UP 🤝
            </div>
            <div
              ref={skipStampRef}
              style={{ opacity: 0 }}
              className="pointer-events-none absolute right-5 top-5 z-30 rotate-12 rounded-xl border-4 border-slate-600 bg-slate-800/90 px-4 py-1.5 text-sm font-black tracking-wider text-white shadow-lg"
            >
              SKIP
            </div>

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
                  disabled={isSwipingOut}
                  onClick={() => handleSwipe("left")}
                  className="group flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 bg-white py-3.5 text-sm font-bold text-slate-600 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 active:scale-95 disabled:opacity-60"
                >
                  <X className="h-5 w-5 text-slate-500 group-hover:scale-110 transition-transform" />
                  Skip
                </button>
                <button
                  type="button"
                  disabled={isSwipingOut}
                  onClick={() => handleSwipe("right")}
                  className="group flex flex-[1.4] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110 active:scale-95 disabled:opacity-60"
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
