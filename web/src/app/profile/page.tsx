"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  Bookmark,
  Camera,
  CheckCircle2,
  Clock,
  Linkedin,
  Loader2,
  Mail,
  Rocket,
  Save,
  Send,
  ShieldCheck,
  ShoppingBag,
  X,
} from "lucide-react";
import { supabase, uploadStorageFile, getInitials } from "@/lib/supabase";
import {
  getExistingPushSubscription,
  getPushPermission,
  isPushSupported,
  subscribeToWebPush,
  triggerTestNotification,
  unsubscribeFromWebPush,
} from "@/lib/notifications";
import { useAuth } from "@/components/AuthProvider";
import {
  ACADEMIC_STREAMS,
  BUILDER_ROLES,
  CAMPUS_INTERESTS,
  COLLEGE_GROUPS,
  MAX_SKILLS,
  OPEN_TO_OPTIONS,
  POPULAR_SKILLS,
  isValidLinkedInUrl,
  parseStringArray,
} from "@/lib/constants";
import type { Product, Squad } from "@/lib/types";

type PushStatus = "loading" | "enabled" | "not_enabled" | "blocked" | "unsupported";

interface NotificationPrefs {
  email_enabled: boolean;
  chat_push_enabled: boolean;
  new_postings_enabled: boolean;
}

const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  email_enabled: true,
  chat_push_enabled: true,
  new_postings_enabled: true,
};

export default function ProfilePage() {
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();

  const [fullName, setFullName] = useState("");
  const [college, setCollege] = useState("");
  const [stream, setStream] = useState("");
  const [major, setMajor] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("");
  const [headline, setHeadline] = useState("");
  const [builderRole, setBuilderRole] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState("");
  const [skillError, setSkillError] = useState<string | null>(null);
  const [linkedinError, setLinkedinError] = useState<string | null>(null);
  const [openTo, setOpenTo] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [mySquads, setMySquads] = useState<Squad[]>([]);
  const [savedItems, setSavedItems] = useState<Product[]>([]);

  const [pushStatus, setPushStatus] = useState<PushStatus>("loading");
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(
    DEFAULT_NOTIFICATION_PREFS
  );
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [savingPrefKey, setSavingPrefKey] = useState<keyof NotificationPrefs | null>(null);
  const [prefsFeedback, setPrefsFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [testingNotif, setTestingNotif] = useState(false);
  const [testFeedback, setTestFeedback] = useState<{
    ok: boolean;
    summary: string;
    note?: string;
  } | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || "");
    setCollege(profile.college || "");
    setStream(profile.stream || "");
    setMajor(profile.major || "");
    setYearOfStudy(profile.year_of_study || "");
    setHeadline(profile.headline || "");
    setBuilderRole(profile.builder_role || "");
    setSkills((profile.skills || []).slice(0, MAX_SKILLS));
    setInterests(parseStringArray(profile.interests));
    setOpenTo(profile.open_to || []);
    setBio(profile.bio || "");
    setGithubUrl(profile.github_url || "");
    setLinkedinUrl(profile.linkedin_url || "");
    setPortfolioUrl(profile.portfolio_url || "");
    setAvatarUrl(profile.avatar_url || null);
    setSkillError(null);
    setLinkedinError(null);
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function loadMine() {
      const [prodRes, squadRes, savedRes] = await Promise.all([
        supabase
          .from("products")
          .select("*")
          .eq("seller_id", user!.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("squads")
          .select("*")
          .eq("creator_id", user!.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("saved_items")
          .select("product_id, products(*)")
          .eq("user_id", user!.id)
          .order("created_at", { ascending: false }),
      ]);

      if (!active) return;
      setMyProducts((prodRes.data || []) as Product[]);
      setMySquads((squadRes.data || []) as Squad[]);
      const savedList = (savedRes.data || [])
        .map((row: { products: unknown }) => row.products as Product | null)
        .filter((p): p is Product => Boolean(p));
      setSavedItems(savedList);
    }

    loadMine();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function loadNotificationSettings() {
      setPrefsLoading(true);

      // 1. Check Chrome / Browser Push support & subscription
      if (!isPushSupported()) {
        if (active) setPushStatus("unsupported");
      } else {
        const perm = getPushPermission();
        if (perm === "unsupported") {
          if (active) setPushStatus("unsupported");
        } else if (perm === "denied") {
          if (active) setPushStatus("blocked");
        } else {
          try {
            const sub = await getExistingPushSubscription();
            if (active) {
              setPushStatus(perm === "granted" && sub ? "enabled" : "not_enabled");
            }
          } catch {
            if (active) setPushStatus("not_enabled");
          }
        }
      }

      // 2. Load saved notification preferences
      const { data: prefRow } = await supabase
        .from("notification_preferences")
        .select("email_enabled, chat_push_enabled, new_postings_enabled")
        .eq("user_id", user!.id)
        .maybeSingle();

      if (!active) return;
      if (prefRow) {
        setNotifPrefs({
          email_enabled: prefRow.email_enabled ?? true,
          chat_push_enabled: prefRow.chat_push_enabled ?? true,
          new_postings_enabled: prefRow.new_postings_enabled ?? true,
        });
      } else {
        setNotifPrefs(DEFAULT_NOTIFICATION_PREFS);
      }
      setPrefsLoading(false);
    }

    loadNotificationSettings();
    return () => {
      active = false;
    };
  }, [user]);

  async function handleTogglePush() {
    if (!user || pushBusy || pushStatus === "unsupported" || pushStatus === "blocked") {
      return;
    }
    setPushBusy(true);
    setPushFeedback(null);
    try {
      if (pushStatus === "enabled") {
        await unsubscribeFromWebPush(user.id);
        const perm = getPushPermission();
        setPushStatus(perm === "denied" ? "blocked" : "not_enabled");
        setPushFeedback({
          type: "success",
          text: "Chrome Push disabled for this browser.",
        });
      } else {
        const res = await subscribeToWebPush(user.id);
        if (res.ok) {
          setPushStatus("enabled");
          setPushFeedback({
            type: "success",
            text: "Chrome Push enabled! Instant campus alerts are live.",
          });
        } else {
          const perm = getPushPermission();
          if (perm === "denied") {
            setPushStatus("blocked");
          }
          setPushFeedback({
            type: "error",
            text:
              res.error ||
              "Unable to enable Chrome Push. Check browser notification permission or VAPID config.",
          });
        }
      }
    } catch (err) {
      setPushFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update push setting.",
      });
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTogglePref(key: keyof NotificationPrefs) {
    if (!user || savingPrefKey) return;
    const prev = notifPrefs;
    const next: NotificationPrefs = { ...prev, [key]: !prev[key] };

    setNotifPrefs(next);
    setSavingPrefKey(key);
    setPrefsFeedback(null);

    const { error } = await supabase.from("notification_preferences").upsert(
      {
        user_id: user.id,
        email_enabled: next.email_enabled,
        chat_push_enabled: next.chat_push_enabled,
        new_postings_enabled: next.new_postings_enabled,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    setSavingPrefKey(null);
    if (error) {
      setNotifPrefs(prev);
      setPrefsFeedback({
        type: "error",
        text: error.message || "Could not save notification preference.",
      });
      return;
    }

    setPrefsFeedback({
      type: "success",
      text: "Notification preferences saved.",
    });
    setTimeout(() => {
      setPrefsFeedback((curr) =>
        curr?.type === "success" ? null : curr
      );
    }, 2500);
  }

  async function handleSendTestNotification() {
    if (!user || testingNotif) return;
    setTestingNotif(true);
    setTestFeedback(null);
    try {
      const res = await triggerTestNotification();
      if (res.ok) {
        const pushMark = res.pushSent ? "✓" : "○";
        const emailMark = res.emailSent ? "✓" : "○";
        const summary = `Test sent! In-App Bell ✓ · Chrome Push ${pushMark} · Email ${emailMark}`;

        let note: string | undefined;
        if (!res.pushSent && !res.emailSent) {
          note =
            pushStatus === "enabled"
              ? "In-App Bell delivered. VAPID or Resend secrets may still be pending on Supabase."
              : "In-App Bell delivered. Enable Chrome Push above (and ensure VAPID/Resend secrets are set) for Push & Email.";
        } else if (!res.pushSent) {
          note =
            pushStatus === "enabled"
              ? "Chrome Push was skipped — VAPID keys may still be pending on the server."
              : "Enable Chrome Push above to receive browser push notifications too.";
        } else if (!res.emailSent) {
          note = notifPrefs.email_enabled
            ? "Email was skipped — Resend API key may still be pending on Supabase."
            : "Email Alerts toggle is currently off.";
        }

        setTestFeedback({ ok: true, summary, note });
      } else {
        setTestFeedback({
          ok: false,
          summary: res.error || "Could not send test notification.",
          note: "Check that the notification Edge Function and VAPID/Resend secrets are configured.",
        });
      }
    } catch (err) {
      setTestFeedback({
        ok: false,
        summary:
          err instanceof Error ? err.message : "Failed to trigger test notification.",
        note: "Notification delivery service or VAPID/Resend secrets may still be pending.",
      });
    } finally {
      setTestingNotif(false);
    }
  }

  const isAtSkillLimit = skills.length >= MAX_SKILLS;
  const customSelectedSkills = skills.filter(
    (sk) => !(POPULAR_SKILLS as readonly string[]).includes(sk)
  );
  const collegeInGroups =
    !college || COLLEGE_GROUPS.some((group) => group.colleges.includes(college));

  function toggleTag(list: string[], setList: (v: string[]) => void, item: string) {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  }

  function toggleSkill(item: string) {
    if (skills.includes(item)) {
      setSkills(skills.filter((s) => s !== item));
      setSkillError(null);
      return;
    }
    if (skills.length >= MAX_SKILLS) {
      setSkillError(`You can select up to ${MAX_SKILLS} skills max. Remove one to add another.`);
      return;
    }
    setSkills([...skills, item]);
    setSkillError(null);
  }

  function addCustomSkill() {
    const clean = customSkill.trim();
    if (!clean) return;
    if (skills.includes(clean)) {
      setCustomSkill("");
      setSkillError(null);
      return;
    }
    if (skills.length >= MAX_SKILLS) {
      setSkillError(`Maximum ${MAX_SKILLS} skills allowed. Remove a skill before adding "${clean}".`);
      return;
    }
    setSkills([...skills, clean].slice(0, MAX_SKILLS));
    setCustomSkill("");
    setSkillError(null);
  }

  function handleLinkedinChange(value: string) {
    setLinkedinUrl(value);
    const trimmed = value.trim();
    if (!trimmed) {
      setLinkedinError(null);
    } else if (!isValidLinkedInUrl(trimmed)) {
      setLinkedinError("Enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/your-handle).");
    } else {
      setLinkedinError(null);
    }
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingPhoto(true);
    try {
      const { publicUrl } = await uploadStorageFile("avatars", user.id, file);
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: publicUrl, profile_photos: JSON.stringify([publicUrl]) })
        .eq("id", user.id);
      if (error) throw error;
      setAvatarUrl(publicUrl);
      await refreshProfile();
      setSavedToast("Profile photo updated for your UniMatch swipe card!");
      setTimeout(() => setSavedToast(null), 3500);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;

    const trimmedLinkedin = linkedinUrl.trim();
    if (trimmedLinkedin && !isValidLinkedInUrl(trimmedLinkedin)) {
      setLinkedinError("Enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/your-handle).");
      return;
    }

    const cappedSkills = skills.slice(0, MAX_SKILLS);
    setSaving(true);
    setSavedToast(null);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim() || null,
          college: college || null,
          stream: stream || null,
          major: major.trim() || null,
          year_of_study: yearOfStudy || null,
          headline: headline.trim() || null,
          builder_role: builderRole || null,
          skills: cappedSkills,
          interests: JSON.stringify(interests),
          open_to: openTo,
          bio: bio.trim() || null,
          github_url: githubUrl.trim() || null,
          linkedin_url: trimmedLinkedin || null,
          portfolio_url: portfolioUrl.trim() || null,
        })
        .eq("id", user.id);

      if (error) throw error;
      setSkills(cappedSkills);
      await refreshProfile();
      setSavedToast("Campus profile saved! You're now discoverable on UniMatch.");
      setTimeout(() => setSavedToast(null), 3500);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Sign in to edit your profile</h1>
        <Link
          href="/auth?next=/profile"
          className="mt-5 inline-flex items-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Main Profile Card Form */}
      <div className="lg:col-span-2 space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-4">
              <div className="relative">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={fullName || "Profile"}
                    className="h-16 w-16 rounded-2xl object-cover border border-slate-200"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white">
                    {getInitials(fullName || user?.email)}
                  </div>
                )}
                <label
                  title="Upload card photo"
                  className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-slate-900 text-white shadow-md hover:bg-indigo-600"
                >
                  {uploadingPhoto ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Your Campus Profile Card</h1>
                <p className="text-sm text-slate-500">
                  Used on UniMatch swipe cards across GGSIPU, DU &amp; Delhi-NCR campuses.
                </p>
              </div>
            </div>
            {profile?.is_verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Verified Student
              </span>
            )}
          </div>

          {savedToast && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              {savedToast}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  College (GGSIPU, DU &amp; Delhi-NCR)
                </label>
                <select
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="">Select College</option>
                  {!collegeInGroups && (
                    <option value={college}>{college}</option>
                  )}
                  {COLLEGE_GROUPS.map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.colleges.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Academic Stream
                </label>
                <select
                  value={stream}
                  onChange={(e) => setStream(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="">Select Stream</option>
                  {ACADEMIC_STREAMS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Primary Strength / Role
                </label>
                <select
                  value={builderRole}
                  onChange={(e) => setBuilderRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="">Select Strength</option>
                  {BUILDER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Course / Degree
                </label>
                <input
                  type="text"
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="e.g. B.Tech CSE, BBA, B.Com (Hons), BA Economics"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Year
                </label>
                <select
                  value={yearOfStudy}
                  onChange={(e) => setYearOfStudy(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="">Select Year</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                  <option value="Postgrad">Postgrad</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                Card Headline
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Case comp enthusiast & startup builder · Always down for Delhi college fests & coffee chats"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                About You / What You Want to Build Together
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Clubs/societies you're in, competitions you've done, or what kind of teammates & friends you want to meet across Delhi campuses..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Looking For
              </label>
              <div className="flex flex-wrap gap-2">
                {OPEN_TO_OPTIONS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(openTo, setOpenTo, tag)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      openTo.includes(tag)
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold uppercase text-slate-600">
                  Skills &amp; Strengths
                </label>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    isAtSkillLimit
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {skills.length} / {MAX_SKILLS} max
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_SKILLS.map((sk) => {
                  const selected = skills.includes(sk);
                  const disabled = !selected && isAtSkillLimit;
                  return (
                    <button
                      key={sk}
                      type="button"
                      disabled={disabled}
                      onClick={() => toggleSkill(sk)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? "bg-indigo-600 text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white"
                      }`}
                    >
                      {sk}
                    </button>
                  );
                })}
                {customSelectedSkills.map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => toggleSkill(sk)}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                  >
                    {sk}
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  value={customSkill}
                  disabled={isAtSkillLimit}
                  onChange={(e) => setCustomSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCustomSkill();
                    }
                  }}
                  placeholder={
                    isAtSkillLimit
                      ? `Max ${MAX_SKILLS} skills reached — deselect one to add another`
                      : "Add any custom skill (e.g. Tally, Illustrator, MUNs, Acting)..."
                  }
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={isAtSkillLimit || !customSkill.trim()}
                  onClick={addCustomSkill}
                  className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Add
                </button>
              </div>
              {(skillError || isAtSkillLimit) && (
                <p className="mt-1.5 text-xs font-medium text-amber-700">
                  {skillError || `Maximum ${MAX_SKILLS} skills selected. Click any selected skill to swap it out.`}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Campus Interests &amp; Vibes
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CAMPUS_INTERESTS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleTag(interests, setInterests, item)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      interests.includes(item)
                        ? "bg-amber-500 text-slate-950"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div
                className={`rounded-xl border p-3.5 ${
                  linkedinError
                    ? "border-red-300 bg-red-50/50"
                    : "border-indigo-200 bg-indigo-50/60"
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-indigo-950">
                    <Linkedin className="h-3.5 w-3.5 text-indigo-600" />
                    LinkedIn URL
                  </label>
                  <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    Required for UniMatch visibility
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="url"
                  value={linkedinUrl}
                  onChange={(e) => handleLinkedinChange(e.target.value)}
                  placeholder="https://linkedin.com/in/your-profile"
                  className={`w-full rounded-xl border bg-white px-3 py-2 text-xs focus:outline-none ${
                    linkedinError
                      ? "border-red-400 focus:border-red-500"
                      : "border-indigo-200 focus:border-indigo-500"
                  }`}
                />
                {linkedinError ? (
                  <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {linkedinError}
                  </p>
                ) : !linkedinUrl.trim() ? (
                  <p className="mt-1.5 text-[11px] font-medium text-indigo-800">
                    Add your LinkedIn profile so verified Delhi college students can discover and trust you on UniMatch.
                  </p>
                ) : (
                  <p className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    Valid LinkedIn URL — your card is eligible for UniMatch discovery.
                  </p>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    GitHub URL (Optional)
                  </label>
                  <input
                    type="url"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                    Portfolio / Behance / Link
                  </label>
                  <input
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || Boolean(linkedinError)}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Campus Profile
            </button>
          </form>
        </div>
      </div>

      {/* Right Column: Verification + My Activity */}
      <div className="space-y-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <h2 className="flex items-center gap-2 font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Verified Student Badge
          </h2>

          {profile?.is_verified ? (
            <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                Verified Delhi College Student
              </p>
              <p className="text-xs text-emerald-700">
                Your badge is active across UniMatch &amp; UniThrift across GGSIPU, DU &amp; Delhi-NCR campuses.
              </p>
              {profile.college_email && (
                <p className="flex items-center gap-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-xs font-medium text-emerald-900">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="truncate">{profile.college_email}</span>
                </p>
              )}
            </div>
          ) : profile?.verification_status === "pending" ? (
            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900">
                <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                Verification Pending Review
              </p>
              <p className="text-xs text-amber-800">
                Your ID card is stored privately and awaiting admin review. Want instant verification? Try College Email OTP on the verification page.
              </p>
            </div>
          ) : profile?.verification_status === "rejected" ? (
            <div className="space-y-1.5 rounded-xl border border-red-200 bg-red-50 p-3.5">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                Verification Needs Attention
              </p>
              <p className="text-xs text-red-700">
                {profile.verification_feedback ||
                  "Your previous submission couldn't be verified. Please re-upload a clear college ID or verify via college email OTP."}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Verify with your GGSIPU, DU, or Delhi-NCR college ID card or official college email OTP to unlock the Verified Student badge on UniMatch &amp; UniThrift.
            </p>
          )}

          <Link
            href="/verify"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-center text-xs font-bold text-white transition-colors hover:bg-indigo-600"
          >
            Go to Verification Page (ID Card / College Email OTP) →
          </Link>
        </div>

        {/* Notification & Chrome Push Settings */}
        <div
          id="notifications"
          className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <BellRing className="h-5 w-5 text-indigo-600" />
              Notification &amp; Chrome Push Settings
            </h2>
          </div>

          {/* Chrome / Browser Push Status + Toggle */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                Chrome / Browser Push
              </span>
              {pushStatus === "loading" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Checking
                </span>
              ) : pushStatus === "enabled" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" />
                  Enabled
                </span>
              ) : pushStatus === "blocked" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                  <BellOff className="h-3 w-3" />
                  Blocked in browser
                </span>
              ) : pushStatus === "unsupported" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  Unsupported
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  Not enabled
                </span>
              )}
            </div>

            {pushStatus === "blocked" ? (
              <p className="text-[11px] leading-relaxed text-red-700">
                Notifications are blocked for this site in your browser settings. Click the lock icon in Chrome&apos;s address bar to allow notifications, then reload.
              </p>
            ) : pushStatus === "unsupported" ? (
              <p className="text-[11px] leading-relaxed text-slate-500">
                Web Push isn&apos;t supported in this browser. Use Chrome, Edge, or install the PWA to get push alerts.
              </p>
            ) : (
              <button
                type="button"
                onClick={handleTogglePush}
                disabled={pushBusy || pushStatus === "loading"}
                className={`flex w-full items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-60 ${
                  pushStatus === "enabled"
                    ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    : "bg-indigo-600 text-white hover:bg-indigo-700"
                }`}
              >
                {pushBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : pushStatus === "enabled" ? (
                  <BellOff className="h-3.5 w-3.5" />
                ) : (
                  <Bell className="h-3.5 w-3.5" />
                )}
                {pushStatus === "enabled" ? "Disable Push" : "Enable Chrome Push"}
              </button>
            )}

            {pushFeedback && (
              <p
                className={`text-[11px] font-medium ${
                  pushFeedback.type === "success"
                    ? "text-emerald-700"
                    : "text-red-600"
                }`}
              >
                {pushFeedback.text}
              </p>
            )}
          </div>

          {/* Preference Toggles */}
          <div className="space-y-2.5">
            {(
              [
                {
                  key: "email_enabled" as const,
                  title: "Email Alerts",
                  description:
                    "Connects, Squad Applications, Offers, ID Verification",
                },
                {
                  key: "chat_push_enabled" as const,
                  title: "Chat Push Alerts",
                  description: "Direct & Squad messages",
                },
                {
                  key: "new_postings_enabled" as const,
                  title: "New Campus Postings",
                  description:
                    "Same-college/stream new squads & items, max 2/day",
                },
              ] as const
            ).map((item) => {
              const checked = notifPrefs[item.key];
              const isBusy = savingPrefKey === item.key || prefsLoading;
              return (
                <div
                  key={item.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      {item.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={item.title}
                    disabled={isBusy}
                    onClick={() => handleTogglePref(item.key)}
                    className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 disabled:opacity-50 ${
                      checked ? "bg-indigo-600" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                        checked ? "translate-x-4.5" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              );
            })}

            {prefsFeedback && (
              <p
                className={`text-[11px] font-medium ${
                  prefsFeedback.type === "success"
                    ? "text-emerald-700"
                    : "text-red-600"
                }`}
              >
                {prefsFeedback.text}
              </p>
            )}
          </div>

          {/* Send Test Notification */}
          <div className="border-t border-slate-100 pt-3 space-y-2">
            <button
              type="button"
              onClick={handleSendTestNotification}
              disabled={testingNotif}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 disabled:opacity-60"
            >
              {testingNotif ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {testingNotif ? "Sending test..." : "Send Test Notification"}
            </button>

            {testFeedback && (
              <div
                className={`rounded-xl border px-3 py-2 text-[11px] leading-relaxed ${
                  testFeedback.ok
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <p className="font-bold">{testFeedback.summary}</p>
                {testFeedback.note && (
                  <p className="mt-0.5 opacity-90">{testFeedback.note}</p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-bold text-slate-900">
              <Rocket className="h-4 w-4 text-indigo-600" />
              My Squads ({mySquads.length})
            </h2>
            <Link href="/unimatch/new" className="text-xs font-semibold text-indigo-600 hover:underline">
              + New
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {mySquads.length === 0 ? (
              <p className="text-xs text-slate-500">No squads posted yet.</p>
            ) : (
              mySquads.map((s) => (
                <Link
                  key={s.id}
                  href={`/unimatch/${s.id}`}
                  className="block rounded-xl border border-slate-100 bg-slate-50 p-3 hover:border-indigo-200"
                >
                  <p className="text-sm font-bold text-slate-900 truncate">{s.title}</p>
                  <p className="text-xs text-slate-500 capitalize">
                    {s.category} · {s.status}
                  </p>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 font-bold text-slate-900">
              <ShoppingBag className="h-4 w-4 text-emerald-600" />
              My Listings ({myProducts.length})
            </h2>
            <Link href="/marketplace/sell" className="text-xs font-semibold text-emerald-700 hover:underline">
              + Sell
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {myProducts.length === 0 ? (
              <p className="text-xs text-slate-500">No marketplace listings yet.</p>
            ) : (
              myProducts.map((p) => (
                <Link
                  key={p.id}
                  href={`/marketplace/${p.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 hover:border-emerald-200"
                >
                  <span className="text-sm font-bold text-slate-900 truncate">{p.title}</span>
                  <span className="text-xs font-bold text-emerald-700">₹{p.price}</span>
                </Link>
              ))
            )}
          </div>
        </div>

        {savedItems.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-1.5 font-bold text-slate-900">
              <Bookmark className="h-4 w-4 text-slate-700" />
              Saved Items ({savedItems.length})
            </h2>
            <div className="mt-3 space-y-2">
              {savedItems.map((p) => (
                <Link
                  key={p.id}
                  href={`/marketplace/${p.id}`}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 hover:border-emerald-200"
                >
                  <span className="text-sm font-semibold text-slate-900 truncate">{p.title}</span>
                  <span className="text-xs font-bold text-emerald-700">₹{p.price}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
