"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Rocket, Plus, Search, Zap, CheckCircle2, Calendar } from "lucide-react";
import { supabase, fetchPublicProfilesMap, formatRelativeTime } from "@/lib/supabase";
import { SQUAD_CATEGORIES } from "@/lib/constants";
import type { Squad } from "@/lib/types";

export default function OpenSquadsPage() {
  const [squads, setSquads] = useState<Squad[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await supabase
        .from("squads")
        .select("*")
        .eq("status", "open")
        .order("is_featured", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(60);

      if (!active) return;
      const raw = (data || []) as Squad[];
      const map = await fetchPublicProfilesMap(raw.map((s) => s.creator_id));
      if (!active) return;
      setSquads(raw.map((s) => ({ ...s, creator: map[s.creator_id] || null })));
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return squads.filter((s) => {
      if (categoryFilter !== "All" && s.category !== categoryFilter) return false;
      if (!q) return true;
      return `${s.title} ${s.event_name || ""} ${s.description} ${(s.roles_needed || []).join(" ")} ${(s.skills_needed || []).join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [squads, categoryFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Open Competition &amp; Startup Squads
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Case comps, hackathons, college fests, and startup teams recruiting teammates across GGSIPU · DU · DTU · NSUT &amp; Delhi-NCR.
          </p>
        </div>
        <Link
          href="/unimatch/new"
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 self-start"
        >
          <Plus className="h-4 w-4" />
          Post a Squad
        </Link>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {["All", ...SQUAD_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                categoryFilter === cat
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search case comp, SIH, startup..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Rocket className="mx-auto h-9 w-9 text-indigo-400" />
          <h3 className="mt-3 text-base font-bold text-slate-900">No open squads yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Post your Delhi campus case competition, hackathon, or startup team and recruit across GGSIPU, DU, DTU, NSUT — Commerce, Arts, Law &amp; Tech!
          </p>
          <Link
            href="/unimatch/new"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" /> Post a Squad
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((squad) => {
            const isFeatured =
              squad.is_featured &&
              (!squad.featured_until || new Date(squad.featured_until) > new Date());
            return (
              <Link
                key={squad.id}
                href={`/unimatch/${squad.id}`}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 hover:shadow-md transition-all ${
                  isFeatured ? "border-amber-300 ring-1 ring-amber-200/70" : "border-slate-200 hover:border-indigo-300"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {squad.category}
                      </span>
                      {isFeatured && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                          <Zap className="h-3 w-3" /> Featured
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">{formatRelativeTime(squad.created_at)}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">{squad.title}</h3>
                  {squad.event_name && (
                    <p className="text-xs font-semibold text-indigo-600 mt-0.5">{squad.event_name}</p>
                  )}
                  <p className="mt-2 text-sm text-slate-600 line-clamp-2">{squad.description}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {squad.roles_needed.map((r) => (
                      <span key={r} className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                    {squad.creator?.full_name || "Campus Lead"}
                    {squad.creator?.is_verified && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                  </span>
                  <div className="flex items-center gap-3">
                    {squad.deadline && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(squad.deadline).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                      </span>
                    )}
                    <span className="font-bold text-indigo-600">Apply →</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
