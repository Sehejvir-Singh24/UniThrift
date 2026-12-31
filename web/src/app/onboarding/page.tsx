"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  GraduationCap,
  Linkedin,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { supabase, uploadStorageFile, getInitials } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import {
  ACADEMIC_STREAMS,
  BUILDER_ROLES,
  CAMPUS_INTERESTS,
  COLLEGE_GROUPS,
  MAX_SKILLS,
  OPEN_TO_OPTIONS,
  POPULAR_SKILLS,
  isProfileComplete,
  isValidLinkedInUrl,
  parseStringArray,
} from "@/lib/constants";

function normalizeLinkedInUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(www\.)?linkedin\.com\//i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export default function OnboardingPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const hydratedProfileId = useRef<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [college, setCollege] = useState("");
  const [stream, setStream] = useState("");
  const [major, setMajor] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("");
  const [builderRole, setBuilderRole] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [customSkill, setCustomSkill] = useState("");
  const [openTo, setOpenTo] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?next=/onboarding");
    }
  }, [authLoading, user, router]);

  const autoRedirectTarget =
    !authLoading && user && profile
      ? profile.role === "admin"
        ? "/"
        : isProfileComplete(profile)
        ? profile.is_verified
          ? "/unimatch"
          : "/verify"
        : null
      : null;

  useEffect(() => {
    if (autoRedirectTarget) {
      router.replace(autoRedirectTarget);
      return;
    }
    if (authLoading || !user || !profile) return;

    if (hydratedProfileId.current === profile.id) return;
    hydratedProfileId.current = profile.id;

    const metaName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : "";
    setFullName(profile.full_name || metaName || "");
    setCollege(profile.college || "");
    setStream(profile.stream || "");
    setMajor(profile.major || "");
    setYearOfStudy(profile.year_of_study || "");
    setBuilderRole(profile.builder_role || "");
    setLinkedinUrl(profile.linkedin_url || "");
    setSkills((profile.skills || []).slice(0, MAX_SKILLS));
    setOpenTo(profile.open_to || []);
    setInterests(parseStringArray(profile.interests));
    setHeadline(profile.headline || "");
    setBio(profile.bio || "");
    setAvatarUrl(profile.avatar_url || null);
  }, [autoRedirectTarget, authLoading, user, profile, router]);

  const atSkillLimit = skills.length >= MAX_SKILLS;
  const popularSkillSet = new Set<string>(POPULAR_SKILLS);
  const customSelectedSkills = skills.filter((s) => !popularSkillSet.has(s));

  function toggleSkill(skill: string) {
    if (skills.includes(skill)) {
      setSkills(skills.filter((s) => s !== skill));
      return;
    }
    if (skills.length >= MAX_SKILLS) return;
    setSkills([...skills, skill]);
  }

  function addCustomSkill() {
    if (skills.length >= MAX_SKILLS) return;
    const clean = customSkill.trim();
    if (!clean) return;
    const alreadyExists = skills.some(
      (s) => s.toLowerCase() === clean.toLowerCase()
    );
    if (!alreadyExists) {
      setSkills([...skills, clean]);
    }
    setCustomSkill("");
  }

  function toggleTag(list: string[], setList: (v: string[]) => void, item: string) {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  }

  async function handleAvatarUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const { publicUrl } = await uploadStorageFile("avatars", user.id, file);
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({
          avatar_url: publicUrl,
          profile_photos: JSON.stringify([publicUrl]),
        })
        .eq("id", user.id);
      if (updateErr) throw updateErr;
      setAvatarUrl(publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);

    const cleanName = fullName.trim();
    if (!cleanName) {
      setError("Please enter your full name.");
      return;
    }
    if (!college) {
      setError("Please select your college.");
      return;
    }
    if (!stream) {
      setError("Please select your academic stream.");
      return;
    }

    const normalizedLinkedIn = normalizeLinkedInUrl(linkedinUrl);
    setLinkedinUrl(normalizedLinkedIn);
    if (!isValidLinkedInUrl(normalizedLinkedIn)) {
      setError(
        "Please enter a valid LinkedIn profile URL (e.g. https://linkedin.com/in/your-name)."
      );
      return;
    }

    if (skills.length === 0) {
      setError("Please select at least 1 skill (up to 5 max).");
      return;
    }

    setSaving(true);
    try {
      const cappedSkills = skills.slice(0, MAX_SKILLS);
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({
          full_name: cleanName,
          college,
          stream,
          major: major.trim() || null,
          year_of_study: yearOfStudy || null,
          builder_role: builderRole || null,
          linkedin_url: normalizedLinkedIn,
          skills: cappedSkills,
          open_to: openTo,
          interests: JSON.stringify(interests),
          headline: headline.trim() || null,
          bio: bio.trim() || null,
        })
        .eq("id", user.id);

      if (updateErr) throw updateErr;

      await refreshProfile();

      if (!profile?.is_verified && profile?.role !== "admin") {
        router.replace("/verify");
      } else {
        router.replace("/unimatch");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save campus profile."
      );
    } finally {
      setSaving(false);
    }
  }

  if (authLoading || autoRedirectTarget) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-bold text-slate-900">
          Sign in to set up your Campus Profile
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          You need an account to continue with UniMatch &amp; UniThrift onboarding.
        </p>
        <Link
          href="/auth?next=/onboarding"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Go to Sign In <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const normalizedPreview = normalizeLinkedInUrl(linkedinUrl);
  const showLinkedInWarning =
    linkedinUrl.trim().length > 0 && !isValidLinkedInUrl(normalizedPreview);

  return (
    <div className="mx-auto max-w-2xl py-2 sm:py-6">
      {/* Progress Steps */}
      <div className="mb-6 flex items-center justify-center gap-3 text-xs font-semibold">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-white">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[11px]">
            1
          </span>
          Campus Profile
        </span>
        <span className="h-px w-6 bg-slate-300" />
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-500">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-slate-100 text-[11px] text-slate-600">
            2
          </span>
          Student Verification
        </span>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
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
                  {getInitials(fullName || user.email)}
                </div>
              )}
              <label
                title="Upload optional profile photo"
                className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-slate-900 text-white shadow-md hover:bg-indigo-600 transition-colors"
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
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
                <GraduationCap className="h-4 w-4" />
                Mandatory Campus Setup
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Set up your Campus Profile
              </h1>
              <p className="mt-0.5 text-sm text-slate-500">
                One quick screen to unlock UniMatch teammates &amp; campus squads.
              </p>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Core Identity */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                College <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="">Select your college</option>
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

          {/* Academic Details */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Academic Stream <span className="text-red-500">*</span>
              </label>
              <select
                required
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
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Course / Major
              </label>
              <input
                type="text"
                value={major}
                onChange={(e) => setMajor(e.target.value)}
                placeholder="e.g. B.Tech CSE, B.Com (H)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Year of Study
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

          {/* Primary Role & LinkedIn */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Primary Strength / Role
              </label>
              <select
                value={builderRole}
                onChange={(e) => setBuilderRole(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="">Select Primary Role</option>
                {BUILDER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                LinkedIn Profile URL <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Linkedin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  required
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  onBlur={() => setLinkedinUrl((prev) => normalizeLinkedInUrl(prev))}
                  placeholder="linkedin.com/in/your-handle"
                  className={`w-full rounded-xl border bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm focus:bg-white focus:outline-none ${
                    showLinkedInWarning
                      ? "border-red-300 focus:border-red-500"
                      : "border-slate-200 focus:border-indigo-500"
                  }`}
                />
              </div>
              {showLinkedInWarning ? (
                <p className="mt-1 text-xs text-red-600">
                  Enter a valid LinkedIn link like https://linkedin.com/in/your-name
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-400">
                  Auto-formats linkedin.com/in/... links so teammates can check your profile.
                </p>
              )}
            </div>
          </div>

          {/* Top Skills (Max 5) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Top Skills <span className="text-red-500">*</span>
              </label>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  atSkillLimit
                    ? "bg-amber-100 text-amber-800"
                    : skills.length > 0
                    ? "bg-indigo-100 text-indigo-700"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {skills.length} / {MAX_SKILLS} skills selected
              </span>
            </div>

            {customSelectedSkills.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-1.5">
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
            )}

            <div className="flex flex-wrap gap-1.5">
              {POPULAR_SKILLS.map((sk) => {
                const isSelected = skills.includes(sk);
                const isDisabled = atSkillLimit && !isSelected;
                return (
                  <button
                    key={sk}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => toggleSkill(sk)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-indigo-600 text-white hover:bg-indigo-700"
                        : isDisabled
                        ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 opacity-60"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40"
                    }`}
                  >
                    {sk}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                disabled={atSkillLimit}
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomSkill();
                  }
                }}
                placeholder={
                  atSkillLimit
                    ? "Limit reached — deselect a skill first"
                    : "Add custom skill (e.g. Tally, Figma, MUNs)..."
                }
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
              />
              <button
                type="button"
                disabled={atSkillLimit || !customSkill.trim()}
                onClick={addCustomSkill}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Add
              </button>
            </div>

            {atSkillLimit && (
              <p className="mt-2 text-xs font-medium text-amber-700">
                Maximum 5 skills reached — tap a selected skill to swap.
              </p>
            )}
          </div>

          {/* Looking For */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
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

          {/* Campus Interests */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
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

          {/* Headline & Bio */}
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Short Headline
              </label>
              <input
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="e.g. Case comp enthusiast & full-stack builder · Always down for hackathons"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Short Bio
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Societies you're part of, projects or competitions you've done, and who you'd love to build with..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving Campus Profile...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  {profile?.is_verified
                    ? "Save & Enter UniMatch"
                    : "Save & Continue to Student Verification"}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
            <p className="mt-2.5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              You can update your bio, links, and projects anytime from your profile.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
