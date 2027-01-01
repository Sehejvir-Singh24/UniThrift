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
  Send,
  Sparkles,
  Bug,
} from "lucide-react";
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import type { PrivateProfile, Product, Squad, SponsoredOpportunity } from "@/lib/types";

type AdminBugReport = {
  id: string;
  reporter_id: string | null;
  type: "bug" | "ui_bug" | "feature_request" | "help" | string;
  page_url: string | null;
  title: string;
  description: string | null;
  status: "open" | "in_progress" | "resolved" | string;
  created_at: string;
  resolved_at: string | null;
  reporter_name?: string | null;
  reporter_email?: string | null;
  reporter_college?: string | null;
};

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
  const [tab, setTab] = useState<"verifications" | "bugs" | "products" | "squads" | "sponsors" | "broadcast">("verifications");
  const [loading, setLoading] = useState(true);

  // Email Broadcast state (Happy New Year 2027 + Profile Completion Warning)
  const [broadcastTemplate, setBroadcastTemplate] = useState<"happy_new_year_2027" | "profile_completion_warning">("profile_completion_warning");
  const [broadcastSegment, setBroadcastSegment] = useState<"core_missing" | "incomplete_or_unverified" | "unverified_only" | "all">("core_missing");
  const [campaignKey, setCampaignKey] = useState("profile-core-warning-jan-2027");
  const [broadcastSubject, setBroadcastSubject] = useState("⚠️ Action Required: Complete your UniMatch profile to keep it active");
  const [broadcastNote, setBroadcastNote] = useState(
    "We just launched the revamped UniMatch 2027 for verified Delhi college students (GGSIPU, DU, DTU, NSUT & NCR). Complete your missing details within 7 days to stay visible on UniMatch—inactive incomplete profiles will be hidden or removed."
  );
  const [alsoNotify, setAlsoNotify] = useState(true);
  const [batchSize, setBatchSize] = useState(130);
  const [broadcastStats, setBroadcastStats] = useState<{
    totalRecipients: number;
    alreadySent: number;
    remaining: number;
    activeProviders?: string[];
    breakdown?: {
      missingVerification: number;
      missingCollege: number;
      missingPhoto: number;
      missingSkills: number;
      missingLinkedin: number;
    };
  } | null>(null);
  const [broadcastBusy, setBroadcastBusy] = useState<"idle" | "status" | "test" | "batch" | "notify">("idle");
  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);

  const [pendingUsers, setPendingUsers] = useState<AdminPendingProfile[]>([]);
  const [verifiedCount, setVerifiedCount] = useState(0);
  const [unverifiedCount, setUnverifiedCount] = useState(0);
  const [autoApproving, setAutoApproving] = useState(false);
  const [adminToast, setAdminToast] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [squads, setSquads] = useState<Squad[]>([]);
  const [sponsors, setSponsors] = useState<SponsoredOpportunity[]>([]);
  const [bugReports, setBugReports] = useState<AdminBugReport[]>([]);
  const [bugFilter, setBugFilter] = useState<"all" | "open" | "in_progress" | "resolved">("all");
  const [updatingBugId, setUpdatingBugId] = useState<string | null>(null);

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
    const [usersRes, verifiedRes, unverifiedRes, prodRes, squadRes, spRes, bugsRes] = await Promise.all([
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
      supabase
        .from("bug_reports")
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

    const rawBugs = (bugsRes.data || []) as AdminBugReport[];
    const reporterIds = Array.from(
      new Set(rawBugs.map((b) => b.reporter_id).filter((id): id is string => Boolean(id)))
    );
    const reporterMap = new Map<string, { full_name: string | null; email: string | null; college: string | null }>();
    if (reporterIds.length > 0) {
      const { data: repProfiles } = await supabase
        .from("profiles")
        .select("id, full_name, email, college")
        .in("id", reporterIds);
      for (const rp of (repProfiles || []) as { id: string; full_name: string | null; email: string | null; college: string | null }[]) {
        reporterMap.set(rp.id, rp);
      }
    }
    const enrichedBugs: AdminBugReport[] = rawBugs.map((b) => {
      const rep = b.reporter_id ? reporterMap.get(b.reporter_id) : undefined;
      return {
        ...b,
        reporter_name: rep?.full_name ?? null,
        reporter_email: rep?.email ?? null,
        reporter_college: rep?.college ?? null,
      };
    });

    setPendingUsers(withSigned);
    setVerifiedCount(verifiedRes.count ?? 0);
    setUnverifiedCount(unverifiedRes.count ?? 0);
    setProducts((prodRes.data || []) as Product[]);
    setSquads((squadRes.data || []) as Squad[]);
    setSponsors((spRes.data || []) as SponsoredOpportunity[]);
    setBugReports(enrichedBugs);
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

  async function updateBugStatus(bugId: string, nextStatus: "open" | "in_progress" | "resolved") {
    setUpdatingBugId(bugId);
    const { error } = await supabase
      .from("bug_reports")
      .update({
        status: nextStatus,
        resolved_at: nextStatus === "resolved" ? new Date().toISOString() : null,
      })
      .eq("id", bugId);
    setUpdatingBugId(null);
    if (error) {
      alert(error.message);
    } else {
      setBugReports((prev) =>
        prev.map((b) =>
          b.id === bugId
            ? { ...b, status: nextStatus, resolved_at: nextStatus === "resolved" ? new Date().toISOString() : null }
            : b
        )
      );
    }
  }

  function selectBroadcastTemplate(nextTemplate: "happy_new_year_2027" | "profile_completion_warning") {
    setBroadcastTemplate(nextTemplate);
    setBroadcastFeedback(null);
    if (nextTemplate === "happy_new_year_2027") {
      setBroadcastSegment("all");
      setCampaignKey("happy-new-year-2027");
      setBroadcastSubject("✨ Happy New Year 2027 from UniThrift & UniMatch!");
      setBroadcastNote(
        "Wishing you a breakout 2027 filled with new friendships, hackathon & case-comp wins, bold side projects, and unforgettable campus memories across Delhi!"
      );
    } else {
      setBroadcastSegment("core_missing");
      setCampaignKey("profile-core-warning-jan-2027");
      setBroadcastSubject("⚠️ Action Required: Complete your UniMatch profile to keep it active");
      setBroadcastNote(
        "We just launched the revamped UniMatch 2027 for verified Delhi college students (GGSIPU, DU, DTU, NSUT & NCR). Complete your missing details within 7 days to stay visible on UniMatch—inactive incomplete profiles will be hidden or removed."
      );
    }
  }

  const fetchBroadcastStatus = useCallback(async () => {
    setBroadcastBusy("status");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;
      const res = await fetch(`${SUPABASE_URL}/functions/v1/send-broadcast-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          mode: "status",
          template: broadcastTemplate,
          segment: broadcastSegment,
          campaign_key: campaignKey,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setBroadcastStats({
          totalRecipients: data.totalRecipients ?? 0,
          alreadySent: data.alreadySent ?? 0,
          remaining: data.remaining ?? 0,
          activeProviders: data.activeProviders || [],
          breakdown: data.breakdown,
        });
      } else {
        setBroadcastFeedback(data.error || "Could not load campaign stats.");
      }
    } catch (err) {
      setBroadcastFeedback(err instanceof Error ? err.message : "Failed to fetch stats.");
    } finally {
      setBroadcastBusy("idle");
    }
  }, [campaignKey, broadcastTemplate, broadcastSegment]);

  useEffect(() => {
    if (isAdmin && tab === "broadcast") {
      fetchBroadcastStatus();
    }
  }, [isAdmin, tab, fetchBroadcastStatus]);

  async function handleSendTestBroadcast() {
    setBroadcastBusy("test");
    setBroadcastFeedback(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sign in required.");
      const res = await fetch(`${SUPABASE_URL}/functions/v1/send-broadcast-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          mode: "test",
          template: broadcastTemplate,
          segment: broadcastSegment,
          campaign_key: campaignKey,
          subject: broadcastSubject,
          custom_note: broadcastNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Test send failed.");
      setBroadcastFeedback(`Test email sent to ${data.sentTo} via ${data.provider || "provider"}! Check your inbox.`);
    } catch (err) {
      setBroadcastFeedback(err instanceof Error ? err.message : "Test email failed.");
    } finally {
      setBroadcastBusy("idle");
    }
  }

  async function handleNotifyAllInAppPush() {
    const count = broadcastStats?.totalRecipients ?? 0;
    if (!confirm(`Send an In-App Bell & Chrome Push notification to all ${count} targeted user(s)? (100% free, uses 0 email quota)`)) return;
    setBroadcastBusy("notify");
    setBroadcastFeedback(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sign in required.");
      const res = await fetch(`${SUPABASE_URL}/functions/v1/send-broadcast-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          mode: "notify_only",
          template: broadcastTemplate,
          segment: broadcastSegment,
          subject: broadcastSubject,
          custom_note: broadcastNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Notification broadcast failed.");
      setBroadcastFeedback(`Sent In-App Bell + Chrome Push notifications to ${data.notifiedCount} user(s)!`);
    } catch (err) {
      setBroadcastFeedback(err instanceof Error ? err.message : "Failed to notify users.");
    } finally {
      setBroadcastBusy("idle");
    }
  }

  async function handleSendBroadcastBatch() {
    const countToSend = Math.min(batchSize, broadcastStats?.remaining ?? batchSize);
    if (countToSend <= 0) {
      setBroadcastFeedback("All targeted users have already received this campaign!");
      return;
    }
    if (
      !confirm(
        `Send "${broadcastSubject}" to up to ${countToSend} unsent targeted user(s)? Already-emailed users are automatically skipped.`
      )
    ) {
      return;
    }
    setBroadcastBusy("batch");
    setBroadcastFeedback(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Sign in required.");
      const res = await fetch(`${SUPABASE_URL}/functions/v1/send-broadcast-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          mode: "send_batch",
          template: broadcastTemplate,
          segment: broadcastSegment,
          campaign_key: campaignKey,
          subject: broadcastSubject,
          custom_note: broadcastNote,
          batch_size: batchSize,
          also_notify: alsoNotify,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Batch send failed.");
      setBroadcastStats((prev) => ({
        ...prev,
        totalRecipients: data.totalRecipients ?? 0,
        alreadySent: data.alreadySent ?? 0,
        remaining: data.remaining ?? 0,
      }));
      const extra = data.rateLimited
        ? " Paused cleanly because all active providers hit their daily limit — click Send Batch tomorrow (or add Brevo/Mailjet key) for the rest."
        : "";
      const providersText = data.providersUsed?.length ? ` via ${data.providersUsed.join(" + ")}` : "";
      setBroadcastFeedback(
        `Batch complete${providersText}: Sent ${data.sentCount} emails${data.notifiedCount ? ` + ${data.notifiedCount} bell/push alerts` : ""}, Failed ${data.failedCount}, Remaining ${data.remaining}.${extra}${data.lastError ? ` (${data.lastError})` : ""}`
      );
    } catch (err) {
      setBroadcastFeedback(err instanceof Error ? err.message : "Batch send failed.");
    } finally {
      setBroadcastBusy("idle");
    }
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
          {
            id: "bugs",
            label: `🐛 Bug Reports (${bugReports.filter((b) => b.status !== "resolved").length} open / ${bugReports.length})`,
          },
          { id: "broadcast", label: "✨ Email Broadcast" },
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

      {tab === "bugs" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: "all", label: `All (${bugReports.length})` },
                { id: "open", label: `Open (${bugReports.filter((b) => b.status === "open").length})` },
                { id: "in_progress", label: `In Progress (${bugReports.filter((b) => b.status === "in_progress").length})` },
                { id: "resolved", label: `Resolved (${bugReports.filter((b) => b.status === "resolved").length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setBugFilter(f.id as typeof bugFilter)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    bugFilter === f.id
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="text-xs font-semibold text-indigo-600 hover:underline"
            >
              Refresh Reports
            </button>
          </div>

          <div className="space-y-3">
            {bugReports.filter((b) => bugFilter === "all" || b.status === bugFilter).length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No bug reports in this filter.
              </div>
            ) : (
              bugReports
                .filter((b) => bugFilter === "all" || b.status === bugFilter)
                .map((b) => {
                  const statusBadge =
                    b.status === "resolved"
                      ? "bg-emerald-100 text-emerald-800"
                      : b.status === "in_progress"
                        ? "bg-indigo-100 text-indigo-800"
                        : "bg-red-100 text-red-800";
                  const typeLabel =
                    b.type === "ui_bug"
                      ? "🎨 UI Bug"
                      : b.type === "feature_request"
                        ? "✨ Feature Request"
                        : b.type === "help"
                          ? "❓ Help"
                          : "🐛 Bug";

                  return (
                    <div
                      key={b.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                              {typeLabel}
                            </span>
                            <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${statusBadge}`}>
                              {b.status.replace("_", " ")}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(b.created_at).toLocaleString("en-IN", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              })}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900">{b.title}</h3>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {b.status !== "open" && (
                            <button
                              type="button"
                              disabled={updatingBugId === b.id}
                              onClick={() => updateBugStatus(b.id, "open")}
                              className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"
                            >
                              Reopen
                            </button>
                          )}
                          {b.status !== "in_progress" && (
                            <button
                              type="button"
                              disabled={updatingBugId === b.id}
                              onClick={() => updateBugStatus(b.id, "in_progress")}
                              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
                            >
                              In Progress
                            </button>
                          )}
                          {b.status !== "resolved" && (
                            <button
                              type="button"
                              disabled={updatingBugId === b.id}
                              onClick={() => updateBugStatus(b.id, "resolved")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      </div>

                      {b.description && (
                        <p className="whitespace-pre-line rounded-xl border border-slate-100 bg-slate-50 p-3 text-sm text-slate-700">
                          {b.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Bug className="h-3.5 w-3.5 text-slate-400" />
                          Reporter:{" "}
                          <strong className="text-slate-800">
                            {b.reporter_name || b.reporter_email || "Anonymous"}
                          </strong>
                          {b.reporter_email && b.reporter_name ? ` (${b.reporter_email})` : ""}
                          {b.reporter_college ? ` · ${b.reporter_college}` : ""}
                        </span>
                        {b.page_url && (
                          <a
                            href={normalizeExternalUrl(b.page_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline break-all"
                          >
                            {b.page_url}
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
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

      {tab === "broadcast" && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Controls */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Sparkles className="h-5 w-5 text-indigo-600" />
                Email &amp; Push Broadcast Studio
              </h2>
              <button
                type="button"
                onClick={fetchBroadcastStatus}
                disabled={broadcastBusy !== "idle"}
                className="text-xs font-semibold text-indigo-600 hover:underline disabled:opacity-50"
              >
                Refresh Stats
              </button>
            </div>

            {/* Template Switcher */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => selectBroadcastTemplate("profile_completion_warning")}
                className={`rounded-xl border p-3 text-left text-xs font-bold transition-all ${
                  broadcastTemplate === "profile_completion_warning"
                    ? "border-amber-400 bg-amber-50 text-amber-950 ring-1 ring-amber-300"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                ⚠️ Complete Profile Warning
                <span className="mt-0.5 block font-normal text-[11px] text-slate-500">
                  Personalized missing items checklist
                </span>
              </button>
              <button
                type="button"
                onClick={() => selectBroadcastTemplate("happy_new_year_2027")}
                className={`rounded-xl border p-3 text-left text-xs font-bold transition-all ${
                  broadcastTemplate === "happy_new_year_2027"
                    ? "border-indigo-400 bg-indigo-50 text-indigo-950 ring-1 ring-indigo-300"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                ✨ Happy New Year 2027
                <span className="mt-0.5 block font-normal text-[11px] text-slate-500">
                  Festive greeting + v2 relaunch
                </span>
              </button>
            </div>

            {/* Missing Fields Breakdown */}
            {broadcastStats?.breakdown && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Live Missing Profile Audit
                </p>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-red-800">
                    Unverified: {broadcastStats.breakdown.missingVerification}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
                    No College: {broadcastStats.breakdown.missingCollege}
                  </span>
                  <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-indigo-900">
                    No Photo: {broadcastStats.breakdown.missingPhoto}
                  </span>
                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-slate-800">
                    No Skills: {broadcastStats.breakdown.missingSkills}
                  </span>
                  <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-900">
                    No LinkedIn: {broadcastStats.breakdown.missingLinkedin}
                  </span>
                </div>
              </div>
            )}

            {broadcastStats && (
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="text-[11px] font-semibold uppercase text-slate-500">Targeted</span>
                  <p className="mt-0.5 text-xl font-bold text-slate-900">{broadcastStats.totalRecipients}</p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <span className="text-[11px] font-semibold uppercase text-emerald-700">Already Sent</span>
                  <p className="mt-0.5 text-xl font-bold text-emerald-900">{broadcastStats.alreadySent}</p>
                </div>
                <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
                  <span className="text-[11px] font-semibold uppercase text-indigo-700">Remaining</span>
                  <p className="mt-0.5 text-xl font-bold text-indigo-900">{broadcastStats.remaining}</p>
                </div>
              </div>
            )}

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-950">
              <strong>Multi-Provider Free Router Active:</strong>{" "}
              {broadcastStats?.activeProviders?.length
                ? broadcastStats.activeProviders.join(" → ")
                : "Resend"}
              . Add <code>BREVO_API_KEY</code> (300/day) and/or <code>MAILJET_API_KEY</code> (200/day) in Supabase Edge Function Secrets to auto-rollover up to <strong>600 free emails/day</strong>.
            </div>

            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Audience Segment</label>
                  <select
                    value={broadcastSegment}
                    onChange={(e) => setBroadcastSegment(e.target.value as typeof broadcastSegment)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold"
                  >
                    <option value="core_missing">Missing College, Photo, or ID Verification (1 combined email)</option>
                    <option value="unverified_only">Unverified ID Only</option>
                    <option value="incomplete_or_unverified">All 5 Fields (ID, College, Photo, Skills, LinkedIn)</option>
                    <option value="all">All Registered Users</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Campaign Dedupe Key</label>
                  <input
                    value={campaignKey}
                    onChange={(e) => setCampaignKey(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Email Subject</label>
                <input
                  value={broadcastSubject}
                  onChange={(e) => setBroadcastSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Message</label>
                <textarea
                  rows={3}
                  value={broadcastNote}
                  onChange={(e) => setBroadcastNote(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Batch Size (Max 300)</label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={batchSize}
                    onChange={(e) => setBatchSize(Math.min(300, Math.max(1, Number(e.target.value) || 90)))}
                    className="w-28 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={alsoNotify}
                    onChange={(e) => setAlsoNotify(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  Also send In-App Bell &amp; Chrome Push
                </label>
              </div>
            </div>

            {broadcastFeedback && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-semibold text-indigo-900">
                {broadcastFeedback}
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={broadcastBusy !== "idle"}
                  onClick={handleSendTestBroadcast}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                >
                  {broadcastBusy === "test" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                  Send Test Email
                </button>
                <button
                  type="button"
                  disabled={broadcastBusy !== "idle" || (broadcastStats !== null && broadcastStats.remaining === 0)}
                  onClick={handleSendBroadcastBatch}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {broadcastBusy === "batch" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending Batch...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Send Email Batch ({Math.min(batchSize, broadcastStats?.remaining ?? batchSize)})
                    </>
                  )}
                </button>
              </div>
              <button
                type="button"
                disabled={broadcastBusy !== "idle" || !broadcastStats?.totalRecipients}
                onClick={handleNotifyAllInAppPush}
                className="w-full rounded-xl border border-emerald-200 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
              >
                {broadcastBusy === "notify"
                  ? "Sending Bell + Chrome Push..."
                  : `🔔 Send Free In-App + Chrome Push Only to All ${broadcastStats?.totalRecipients ?? 0} Users (Uses 0 Email Quota)`}
              </button>
            </div>
          </div>

          {/* Live Template Preview */}
          <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 lg:col-span-6">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Live Template Preview
            </p>
            {broadcastTemplate === "profile_completion_warning" ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="bg-slate-900 p-6 text-center text-white">
                  <span className="inline-block rounded-full border border-amber-400/50 bg-amber-400/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-amber-200">
                    ⚠️ Action Required · Keep Your Profile Active
                  </span>
                  <h3 className="mt-3 text-lg font-extrabold leading-tight">
                    Complete Your UniMatch Profile, Student
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    Takes under 60 seconds · Keeps your account active for 2027
                  </p>
                </div>
                <div className="space-y-3 p-5 text-xs text-slate-700">
                  <p className="font-bold text-slate-900">Hi Student,</p>
                  <p className="leading-relaxed whitespace-pre-line">{broadcastNote}</p>
                  <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 space-y-1.5">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-red-700">
                      Missing on your profile (combined into 1 email per student):
                    </p>
                    <p className="font-semibold text-red-900">❌ Student ID or College Email Verification</p>
                    {broadcastSegment !== "unverified_only" && (
                      <>
                        <p className="font-semibold text-red-900">❌ College Name (GGSIPU / DU / Delhi-NCR)</p>
                        <p className="font-semibold text-red-900">❌ Profile Photo for UniMatch Card</p>
                      </>
                    )}
                    {broadcastSegment === "incomplete_or_unverified" && (
                      <>
                        <p className="font-semibold text-red-900">❌ Top 5 Skills</p>
                        <p className="font-semibold text-red-900">❌ LinkedIn Profile Link</p>
                      </>
                    )}
                  </div>
                  <div className="text-center pt-2">
                    <span className="inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white">
                      Complete My Profile Now →
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="bg-gradient-to-br from-slate-900 via-indigo-900 to-indigo-600 p-6 text-center text-white">
                  <span className="inline-block rounded-full border border-amber-300/40 bg-amber-400/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest text-amber-200">
                    ✨ Happy New Year 2027 ✨
                  </span>
                  <h3 className="mt-3 text-xl font-extrabold leading-tight">
                    Here&apos;s to Building Big in 2027, Student!
                  </h3>
                  <p className="mt-1 text-xs text-indigo-200">
                    UniThrift &amp; UniMatch · GGSIPU · DU · DTU · NSUT &amp; Delhi-NCR
                  </p>
                </div>
                <div className="space-y-3 p-5 text-xs text-slate-700">
                  <p className="font-bold text-slate-900">Hey Student 👋</p>
                  <p className="leading-relaxed whitespace-pre-line">{broadcastNote}</p>
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
                    <p className="font-bold text-indigo-900">🤝 Revamped UniMatch — Swipe for Teammates &amp; Campus Friends</p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Connect across Commerce, Arts, Management, Law &amp; Tech for hackathons, case comps, startups &amp; campus squads.
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <p className="font-bold text-emerald-900">🛍️ UniThrift Marketplace — Now 100% Free to List &amp; Chat</p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      Buy &amp; sell textbooks, calculators, cycles &amp; hostel gear with zero listing fees.
                    </p>
                  </div>
                  <div className="flex justify-center gap-2 pt-2">
                    <span className="rounded-lg bg-indigo-600 px-4 py-2 text-[11px] font-bold text-white">Explore UniMatch 2027 →</span>
                    <span className="rounded-lg bg-[#006e2f] px-4 py-2 text-[11px] font-bold text-white">Browse Marketplace</span>
                  </div>
                </div>
              </div>
            )}
          </div>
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
