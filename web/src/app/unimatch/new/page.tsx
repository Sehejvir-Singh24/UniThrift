"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Rocket, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { BUILDER_ROLES, POPULAR_SKILLS, SQUAD_CATEGORIES } from "@/lib/constants";
import type { SquadCategory } from "@/lib/types";

export default function NewSquadPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<SquadCategory>("Case Competition");
  const [eventName, setEventName] = useState("");
  const [description, setDescription] = useState("");
  const [rolesNeeded, setRolesNeeded] = useState<string[]>(["Strategy & Case Comps"]);
  const [skillsNeeded, setSkillsNeeded] = useState<string[]>(["Case Competitions"]);
  const [customSkill, setCustomSkill] = useState("");
  const [teamSize, setTeamSize] = useState(4);
  const [collegeScope, setCollegeScope] = useState("All Delhi Colleges");
  const [deadline, setDeadline] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleItem(list: string[], setList: (v: string[]) => void, item: string) {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  }

  function addCustomSkill() {
    const clean = customSkill.trim();
    if (!clean) return;
    if (!skillsNeeded.includes(clean)) {
      setSkillsNeeded([...skillsNeeded, clean]);
    }
    setCustomSkill("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push("/auth?next=/unimatch/new");
      return;
    }
    if (rolesNeeded.length === 0) {
      setError("Select at least one role you're looking for.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const { data, error: insertErr } = await supabase
        .from("squads")
        .insert({
          creator_id: user.id,
          title: title.trim(),
          category,
          event_name: eventName.trim() || null,
          description: description.trim(),
          roles_needed: rolesNeeded,
          skills_needed: skillsNeeded,
          team_size: teamSize,
          college_scope: collegeScope,
          deadline: deadline || null,
          status: "open",
        })
        .select("id")
        .single();

      if (insertErr) throw insertErr;
      router.push(`/unimatch/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish squad.");
      setSubmitting(false);
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Sign in to post a squad</h1>
        <p className="mt-2 text-sm text-slate-600">
          Recruit verified college developers, designers, and co-founders for your project.
        </p>
        <Link
          href="/auth?next=/unimatch/new"
          className="mt-5 inline-flex items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/unimatch"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to UniMatch
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Post a Squad or Project</h1>
          <p className="mt-1 text-sm text-slate-600">
            Describe what you&apos;re building and the exact teammates you need.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Project / Squad Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Building an AI Study Copilot for Smart India Hackathon"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SquadCategory)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                {SQUAD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Hackathon / Competition Name
              </label>
              <input
                type="text"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                placeholder="e.g. SIH 2026, DTU Vihaan, E-Summit"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              What are you building &amp; what&apos;s expected? *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain the idea, current progress, timeline, and what each teammate will own..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Roles Needed *
            </label>
            <div className="flex flex-wrap gap-2">
              {BUILDER_ROLES.map((role) => {
                const selected = rolesNeeded.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleItem(rolesNeeded, setRolesNeeded, role)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? "bg-indigo-600 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Skills / Tech Stack
            </label>
            <div className="flex flex-wrap gap-1.5">
              {POPULAR_SKILLS.map((skill) => {
                const selected = skillsNeeded.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => toggleItem(skillsNeeded, setSkillsNeeded, skill)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {skill}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={customSkill}
                onChange={(e) => setCustomSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomSkill();
                  }
                }}
                placeholder="Add custom skill (e.g. Blender, Rust, Canva)"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={addCustomSkill}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Add
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Target Team Size
              </label>
              <input
                type="number"
                min={2}
                max={12}
                value={teamSize}
                onChange={(e) => setTeamSize(Number(e.target.value) || 4)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Campus Scope
              </label>
              <select
                value={collegeScope}
                onChange={(e) => setCollegeScope(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="All Delhi Colleges">All Delhi Colleges</option>
                <option value="Same College Only">Same College Only</option>
                <option value="Remote / Pan-India">Remote / Pan-India</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Deadline (Optional)
              </label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Rocket className="h-4 w-4" />
                Publish Squad
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
