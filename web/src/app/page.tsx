"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingBag, Handshake, ArrowUpRight, Briefcase, ExternalLink } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { SponsoredOpportunity } from "@/lib/types";

export default function GatewayPage() {
  const [sponsors, setSponsors] = useState<SponsoredOpportunity[]>([]);

  useEffect(() => {
    supabase
      .from("sponsored_opportunities")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(3)
      .then(({ data }) => {
        if (data) setSponsors(data as SponsoredOpportunity[]);
      });
  }, []);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-4xl flex-col justify-center py-4 sm:py-8">
      {/* Header Title — Preserves original 2-platform gateway feel */}
      <div className="text-center mb-8">
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-900">
          Welcome to UniThrift 🎓
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-slate-500 max-w-lg mx-auto">
          Choose your platform — verified student marketplace or campus teammate &amp; friend discovery across GGSIPU · DU · DTU · NSUT &amp; Delhi-NCR colleges.
        </p>
      </div>

      {/* Two Distinct Platform Portal Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Platform 1: UniThrift Marketplace */}
        <Link
          href="/marketplace"
          className="group relative flex aspect-[4/3] md:aspect-[4/5] flex-col justify-between overflow-hidden rounded-3xl border border-emerald-200/80 bg-white p-6 shadow-md transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/70 via-white to-emerald-100/60" />

          <div className="relative z-10 flex items-center justify-between">
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
              100% Free Listings
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#006e2f] shadow-xs group-hover:scale-110 transition-transform">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>

          <div className="relative z-10 my-auto flex flex-col items-center justify-center py-4">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-[#006e2f]/10 text-[#006e2f] shadow-sm transition-transform duration-300 group-hover:scale-110">
              <ShoppingBag className="h-11 w-11" />
            </div>
          </div>

          <div className="relative z-10 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-[#006e2f]">
              UniThrift
            </h2>
            <p className="mt-1.5 text-sm font-medium text-emerald-900/75">
              Sustainable campus buy &amp; sell marketplace
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Books · Calculators · Cycles · Hostel Gear
            </p>
          </div>
        </Link>

        {/* Platform 2: UniMatch — Campus Friends, Teammates & Co-Founders */}
        <Link
          href="/unimatch"
          className="group relative flex aspect-[4/3] md:aspect-[4/5] flex-col justify-between overflow-hidden rounded-3xl border border-indigo-900/20 bg-slate-900 p-6 shadow-md transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl"
        >
          {/* Real Campus Boy & Girl Photo — Grabs Attention Without Dating-App Hearts */}
          <img
            src="/assets/campus-students.webp"
            alt="Campus students connecting for friendships, competitions and startups"
            className="absolute inset-0 h-full w-full object-cover opacity-75 transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1e1b4b] via-[#312e81]/65 to-slate-900/25" />

          <div className="relative z-10 flex items-center justify-between">
            <span className="rounded-full bg-white/20 backdrop-blur-md border border-white/25 px-3 py-1 text-xs font-bold text-white">
              GGSIPU · DU · DTU · NSUT &amp; NCR
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 backdrop-blur-md text-white group-hover:scale-110 transition-transform">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>

          <div className="relative z-10 my-auto flex flex-col items-center justify-center py-4">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white shadow-lg transition-transform duration-300 group-hover:scale-110">
              <Handshake className="h-11 w-11" />
            </div>
          </div>

          <div className="relative z-10 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white">
              UniMatch
            </h2>
            <p className="mt-1.5 text-sm font-medium text-indigo-100">
              Swipe to connect for friends, hackathons &amp; startups
            </p>
            <p className="mt-1 text-xs text-indigo-200/90">
              Case Comps · Co-Founders · Societies · Campus Squads
            </p>
          </div>
        </Link>
      </div>

      {/* Optional B2B Sponsored Campus Gigs Row */}
      {sponsors.length > 0 && (
        <section className="mt-10 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <Briefcase className="h-4 w-4 text-amber-600" />
              Featured Campus Gigs &amp; Partners
            </h3>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Sponsored
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {sponsors.map((sp) => (
              <a
                key={sp.id}
                href={sp.cta_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 hover:border-amber-400 transition-colors"
              >
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-900">
                  {sp.badge || sp.type}
                </span>
                <p className="mt-2 text-sm font-bold text-slate-900">{sp.title}</p>
                <p className="mt-1 text-xs text-slate-600 line-clamp-2">{sp.description}</p>
                <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-amber-800">
                  {sp.cta_label} <ExternalLink className="h-3 w-3" />
                </span>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
