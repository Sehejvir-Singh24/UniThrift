"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  CheckCheck,
  XCircle,
  Zap,
  Trash2,
  Briefcase,
  Loader2,
  Plus,
  ExternalLink,
  Clock,
  Users,
  GraduationCap,
  Hash,
  Mail,
  Linkedin,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import type { PrivateProfile, Product, Squad, SponsoredOpportunity } from "@/lib/types";

type AdminPendingProfile = PrivateProfile & {
  unimatch_verification_status?: string | null;
  signedIdUrl?: string;
  idLoadFailed?: boolean;
};

function extractIdCardStoragePath(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  const marker = "/id_cards/";
  const markerIdx = trimmed.indexOf(marker);
  if (markerIdx !== -1) {
    const afterMarker = trimmed.slice(markerIdx + marker.length).split(/[?#]/)[0];
    try {
      const decoded = decodeURIComponent(afterMarker).replace(/^\/+/, "");
      return decoded || null;
    } catch {
      return afterMarker.replace(/^\/+/, "") || null;
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  const cleaned = trimmed.replace(/^\/+/, "").replace(/^id_cards\//, "");
  return cleaned || null;
}

function normalizeExternalUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function AdminPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<"verifications" | "products" | "squads" | "sponsors">("verifications");
  const [loading, setLoading] = useState(true);

  const [pendingUsers, setPendingUsers] = useState<AdminPendingProfile[]>([]);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [unverifiedCount, setUnverifiedCount] = useState(0);
  const [autoApproving, setAutoApproving] = useState(false);
  const [adminToast, setAdminToast] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [squads, setSquads] = useState<Squad[]>([]);
  const [sponsors, setSponsors] = useState<SponsoredOpportunity[]>([]);

  // New sponsor form
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorTitle, setSponsorTitle] = useState("");
  const [sponsorType, setSponsorType] = useState<SponsoredOpportunity["type"]>("Paid Student Gig");
  const [sponsorDesc, setSponsorDesc] = useState("");
  const [sponsorUrl, setSponsorUrl] = useState("");
  const [sponsorBadge, setSponsorBadge] = useState("");
  const [creatingSponsor, setCreatingSponsor] = useState(false);

  const isAdmin = profile?.role === "admin";

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    const [usersRes, verifiedRes, unverifiedRes, prodRes, squadRes, spRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("*")
        .or("verification_status.eq.pending,unimatch_verification_status.eq.pending,id_url.not.is.null")
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("is_verified", true),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .or("is_verified.is.null,is_verified.eq.false"),
      supabase.from("products").select("*").order("created_at", { ascending: false }).limit(80),
      supabase.from("squads").select("*").order("created_at", { ascending: false }).limit(80),
      supabase
        .from("sponsored_opportunities")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    const rawPending = ((usersRes.data || []) as AdminPendingProfile[]).filter((u) => {
      if (u.is_verified === true) return false;
      const isStatusPending =
        u.verification_status === "pending" ||
        u.unimatch_verification_status === "pending";
      const hasIdUrl = Boolean(u.id_url && u.id_url.trim().length > 0);
      const isRejected =
        u.verification_status === "rejected" &&
        u.unimatch_verification_status !== "pending";
      return isStatusPending || (hasIdUrl && !isRejected);
    });

    const withSigned = await Promise.all(
      rawPending.map(async (u): Promise<AdminPendingProfile> => {
        if (!u.id_url || !u.id_url.trim()) return u;

        const storagePath = extractIdCardStoragePath(u.id_url);
        if (!storagePath) {
          return { ...u, signedIdUrl: u.id_url.trim() };
        }

        const { data, error } = await supabase.storage
          .from("id_cards")
          .createSignedUrl(storagePath, 600);

        if (error || !data?.signedUrl) {
          return { ...u, idLoadFailed: true };
        }
        return { ...u, signedIdUrl: data.signedUrl };
      })
    );

    setPendingUsers(withSigned);
    setVerifiedCount(verifiedRes.count ?? 0);
    setUnverifiedCount(unverifiedRes.count ?? 0);
    setProducts((prodRes.data || []) as Product[]);
    setSquads((squadRes.data || []) as Squad[]);
    setSponsors((spRes.data || []) as SponsoredOpportunity[]);
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) loadAll();
    else if (!authLoading) setLoading(false);
  }, [isAdmin, authLoading, loadAll]);

  async function verifyUser(userId: string, approve: boolean) {
    const { error } = await supabase
      .from("profiles")
      .update({
        is_verified: approve,
        verification_status: approve ? "verified" : "rejected",
        unimatch_verification_status: approve ? "verified" : "rejected",
        verification_feedback: approve ? null : "ID card was unclear. Please re-upload.",
      })
      .eq("id", userId);
    if (error) alert(error.message);
    else await loadAll();
  }

  async function handleAutoApproveAll() {
    if (pendingUsers.length === 0) return;
    if (
      !confirm(
        `Auto-approve all ${pendingUsers.length} pending verification(s)? Every pending student will immediately receive the Verified Student badge.`
      )
    ) {
      return;
    }

    setAutoApproving(true);
    setAdminToast(null);
    try {
      const { data, error } = await supabase.rpc("admin_auto_approve_all_verifications");
      if (error) throw error;
      const approvedCount = typeof data === "number" ? data : pendingUsers.length;
      setAdminToast(`Auto-approved ${approvedCount} pending student verification(s).`);
      setTimeout(() => setAdminToast(null), 4000);
      await loadAll();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to auto-approve pending verifications.");
    } finally {
      setAutoApproving(false);
    }
  }

  async function toggleProductBoost(productId: string, currentlyBoosted: boolean) {
    const { error } = await supabase.rpc("admin_set_product_boost", {
      p_product_id: productId,
      p_days: currentlyBoosted ? null : 7,
    });
    if (error) alert(error.message);
    else await loadAll();
  }

  async function deleteProduct(productId: string) {
    if (!confirm("Delete this product?")) return;
    const { error } = await supabase.from("products").delete().eq("id", productId);
    if (error) alert(error.message);
    else await loadAll();
  }

  async function toggleSquadFeature(squad: Squad) {
    const next = !squad.is_featured;
    const { error } = await supabase
      .from("squads")
      .update({
        is_featured: next,
        featured_until: next ? new Date(Date.now() + 7 * 86400000).toISOString() : null,
      })
      .eq("id", squad.id);
    if (error) alert(error.message);
    else await loadAll();
  }

  async function deleteSquad(squadId: string) {
    if (!confirm("Delete this squad?")) return;
    const { error } = await supabase.from("squads").delete().eq("id", squadId);
    if (error) alert(error.message);
    else await loadAll();
  }

  async function handleCreateSponsor(e: React.FormEvent) {
    e.preventDefault();
    setCreatingSponsor(true);
    try {
      const { error } = await supabase.from("sponsored_opportunities").insert({
        sponsor_name: sponsorName.trim(),
        title: sponsorTitle.trim(),
        type: sponsorType,
        description: sponsorDesc.trim(),
        cta_url: sponsorUrl.trim(),
        badge: sponsorBadge.trim() || sponsorType,
        is_active: true,
      });
      if (error) throw error;
      setSponsorName("");
      setSponsorTitle("");
      setSponsorDesc("");
      setSponsorUrl("");
      setSponsorBadge("");
      await loadAll();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to add sponsor.");
    } finally {
      setCreatingSponsor(false);
    }
  }

  async function deleteSponsor(id: string) {
    const { error } = await supabase.from("sponsored_opportunities").delete().eq("id", id);
    if (error) alert(error.message);
    else await loadAll();
  }

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-slate-400" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Admin Access Required</h1>
        <p className="mt-1 text-sm text-slate-600">
          Sign in with your administrator account to access moderation and sponsor management.
        </p>
        <Link href="/" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          ← Return Home
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">UniThrift Admin Panel</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage private student verifications, marketplace boosts, squads, and paid B2B sponsors.
        </p>
      </div>

      <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
        {[
          { id: "verifications", label: `ID Verifications (${pendingUsers.length})` },
          { id: "sponsors", label: `B2B Sponsors & Gigs (${sponsors.length})` },
          { id: "squads", label: `UniMatch Squads (${squads.length})` },
          { id: "products", label: `Marketplace (${products.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold ${
              tab === t.id ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "verifications" && (
        <div className="space-y-4">
          {/* Verification Summary Stat Strip + Bulk Action */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch sm:justify-between">
            <div className="grid flex-1 grid-cols-3 gap-3">
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  Pending
                </div>
                <p className="mt-1 text-2xl font-bold text-amber-950">{pendingUsers.length}</p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Total Verified
                </div>
                <p className="mt-1 text-2xl font-bold text-emerald-950">{verifiedCount}</p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  <Users className="h-3.5 w-3.5 text-slate-500" />
                  Total Unverified
                </div>
                <p className="mt-1 text-2xl font-bold text-slate-900">{unverifiedCount}</p>
              </div>
            </div>

            <div className="flex items-center">
              <button
                type="button"
                disabled={autoApproving || pendingUsers.length === 0}
                onClick={handleAutoApproveAll}
                className="inline-flex h-full w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {autoApproving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCheck className="h-4 w-4" />
                )}
                {autoApproving ? "Approving..." : "Auto-Approve All Pending"}
              </button>
            </div>
          </div>

          {adminToast && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {adminToast}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {pendingUsers.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No pending student ID verifications.
              </div>
            ) : (
              pendingUsers.map((u) => (
                <div key={u.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 truncate">{u.full_name || u.email}</h3>
                      <p className="text-xs text-slate-500 truncate">{u.email}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-amber-800">
                      {u.verification_status || "ID Uploaded"}
                    </span>
                  </div>

                  <div className="grid gap-1.5 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                    <div className="flex items-center gap-2 text-slate-700">
                      <GraduationCap className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="font-semibold text-slate-500">College:</span>
                      <span className="truncate font-medium text-slate-900">
                        {u.college || "Not set"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      <Hash className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="font-semibold text-slate-500">Enrollment:</span>
                      <span className="truncate font-medium text-slate-900">
                        {u.enrollment_number || "Not provided"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="font-semibold text-slate-500">College Email:</span>
                      <span className="truncate font-medium text-slate-900">
                        {u.college_email || "Not provided"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      <Linkedin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="font-semibold text-slate-500">LinkedIn:</span>
                      {u.linkedin_url ? (
                        <a
                          href={normalizeExternalUrl(u.linkedin_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 truncate font-semibold text-indigo-600 hover:underline"
                        >
                          <span className="truncate">{u.linkedin_url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-slate-400">Not provided</span>
                      )}
                    </div>
                  </div>

                  {u.signedIdUrl ? (
                    <a
                      href={u.signedIdUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                    >
                      <img
                        src={u.signedIdUrl}
                        alt="Student ID"
                        className="max-h-48 w-full object-contain"
                      />
                    </a>
                  ) : u.idLoadFailed ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      Unable to sign ID preview for path: <code className="break-all">{u.id_url}</code>
                    </div>
                  ) : null}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => verifyUser(u.id, true)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-4 w-4" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => verifyUser(u.id, false)}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-red-200 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                    >
                      <XCircle className="h-4 w-4" /> Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "sponsors" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleCreateSponsor}
            className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3.5 h-fit"
          >
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <Briefcase className="h-4 w-4 text-amber-600" />
              Add Paid Sponsor / Student Gig / PG Partner
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={sponsorName}
                onChange={(e) => setSponsorName(e.target.value)}
                placeholder="Sponsor Name (e.g. Stanza PG, Devfolio)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <select
                value={sponsorType}
                onChange={(e) => setSponsorType(e.target.value as SponsoredOpportunity["type"])}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="Paid Student Gig">Paid Student Gig</option>
                <option value="Hackathon Sponsor">Hackathon Sponsor</option>
                <option value="PG Partner">PG Partner</option>
                <option value="Campus Deal">Campus Deal</option>
              </select>
            </div>
            <input
              required
              value={sponsorTitle}
              onChange={(e) => setSponsorTitle(e.target.value)}
              placeholder="Headline (e.g. Paid React Intern · ₹15k/mo Remote)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              value={sponsorDesc}
              onChange={(e) => setSponsorDesc(e.target.value)}
              placeholder="Short pitch shown on the Home page..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                type="url"
                value={sponsorUrl}
                onChange={(e) => setSponsorUrl(e.target.value)}
                placeholder="https://apply-link-or-whatsapp"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <input
                value={sponsorBadge}
                onChange={(e) => setSponsorBadge(e.target.value)}
                placeholder="Badge (e.g. ₹15k Stipend, ₹50k Prize)"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={creatingSponsor}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              {creatingSponsor ? "Publishing..." : "Publish Sponsored Slot"}
            </button>
          </form>

          <div className="space-y-3">
            {sponsors.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No active sponsors yet. Sell ₹500–₹2,000/mo featured slots to local PGs, coaching centers, or hiring startups!
              </div>
            ) : (
              sponsors.map((sp) => (
                <div
                  key={sp.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      {sp.badge || sp.type}
                    </span>
                    <h3 className="mt-1.5 font-bold text-slate-900">{sp.title}</h3>
                    <p className="text-xs text-slate-500">{sp.sponsor_name}</p>
                    <a
                      href={sp.cta_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
                    >
                      {sp.cta_url} <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteSponsor(sp.id)}
                    className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === "squads" && (
        <div className="space-y-2.5">
          {squads.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div>
                <Link href={`/unimatch/${s.id}`} className="font-bold text-slate-900 hover:underline">
                  {s.title}
                </Link>
                <p className="text-xs text-slate-500">
                  {s.category} · {s.status} {s.is_featured ? "· ⚡ Featured" : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => toggleSquadFeature(s)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900"
                >
                  <Zap className="h-3.5 w-3.5" />
                  {s.is_featured ? "Unfeature" : "Feature 7d"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteSquad(s.id)}
                  className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "products" && (
        <div className="space-y-2.5">
          {products.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div>
                <Link
                  href={`/marketplace/${p.id}`}
                  className="font-bold text-slate-900 hover:underline"
                >
                  {p.title} — ₹{p.price}
                </Link>
                <p className="text-xs text-slate-500">
                  {p.status || "Available"} {p.is_boosted ? "· ⚡ Boosted" : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => toggleProductBoost(p.id, Boolean(p.is_boosted))}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900"
                >
                  <Zap className="h-3.5 w-3.5" />
                  {p.is_boosted ? "Unboost" : "Boost 7d"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteProduct(p.id)}
                  className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
