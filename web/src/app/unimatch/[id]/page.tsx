"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Zap,
  CheckCircle2,
  Calendar,
  Users,
  Send,
  Loader2,
  Github,
  Linkedin,
  MessageSquare,
} from "lucide-react";
import {
  supabase,
  fetchPublicProfilesMap,
  startFamPayment,
  formatRelativeTime,
} from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import type { CollabMessage, Squad, SquadApplication } from "@/lib/types";

export default function SquadDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const squadId = params.id;

  const [squad, setSquad] = useState<Squad | null>(null);
  const [applications, setApplications] = useState<SquadApplication[]>([]);
  const [myApplication, setMyApplication] = useState<SquadApplication | null>(null);
  const [messages, setMessages] = useState<CollabMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const [roleApplied, setRoleApplied] = useState("");
  const [pitch, setPitch] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [chatText, setChatText] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [boosting, setBoosting] = useState(false);

  const isCreator = Boolean(user && squad && squad.creator_id === user.id);
  const isAcceptedMember = Boolean(
    isCreator || (myApplication && myApplication.status === "accepted")
  );

  const loadSquad = useCallback(async () => {
    setLoading(true);
    const { data: squadRow } = await supabase
      .from("squads")
      .select("*")
      .eq("id", squadId)
      .maybeSingle();

    if (!squadRow) {
      setSquad(null);
      setLoading(false);
      return;
    }

    const s = squadRow as Squad;
    const creatorMap = await fetchPublicProfilesMap([s.creator_id]);
    setSquad({ ...s, creator: creatorMap[s.creator_id] || null });
    if (s.roles_needed?.length) {
      setRoleApplied((prev) => prev || s.roles_needed[0]);
    }

    if (user) {
      const { data: apps } = await supabase
        .from("squad_applications")
        .select("*")
        .eq("squad_id", squadId)
        .order("created_at", { ascending: false });

      const rawApps = (apps || []) as SquadApplication[];
      const applicantMap = await fetchPublicProfilesMap(
        rawApps.map((a) => a.applicant_id)
      );
      const hydrated = rawApps.map((a) => ({
        ...a,
        applicant: applicantMap[a.applicant_id] || null,
      }));
      setApplications(hydrated);
      const mine = hydrated.find((a) => a.applicant_id === user.id) || null;
      setMyApplication(mine);

      if (s.creator_id === user.id || mine?.status === "accepted") {
        const { data: msgs } = await supabase
          .from("collab_messages")
          .select("*")
          .eq("thread_type", "squad")
          .eq("thread_id", squadId)
          .order("created_at", { ascending: true });

        const rawMsgs = (msgs || []) as CollabMessage[];
        const senderMap = await fetchPublicProfilesMap(rawMsgs.map((m) => m.sender_id));
        setMessages(
          rawMsgs.map((m) => ({ ...m, sender: senderMap[m.sender_id] || null }))
        );
      }
    }

    setLoading(false);
  }, [squadId, user]);

  useEffect(() => {
    loadSquad();
  }, [loadSquad]);

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push(`/auth?next=/unimatch/${squadId}`);
      return;
    }
    if (!pitch.trim()) return;
    setSubmitting(true);
    try {
      const { error } = await supabase.from("squad_applications").insert({
        squad_id: squadId,
        applicant_id: user.id,
        role_applied: roleApplied || "Collaborator",
        pitch: pitch.trim(),
      });
      if (error) throw error;
      setPitch("");
      await loadSquad();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not submit application.");
    } finally {
      setSubmitting(false);
    }
  }

  async function updateApplicationStatus(appId: string, status: "accepted" | "declined") {
    const { error } = await supabase
      .from("squad_applications")
      .update({ status })
      .eq("id", appId);
    if (error) {
      alert(error.message);
      return;
    }
    await loadSquad();
  }

  async function updateSquadStatus(nextStatus: "open" | "filled" | "closed") {
    const { error } = await supabase
      .from("squads")
      .update({ status: nextStatus })
      .eq("id", squadId);
    if (error) {
      alert(error.message);
      return;
    }
    await loadSquad();
  }

  async function handleFeatureSquad() {
    setBoosting(true);
    try {
      await startFamPayment({
        purpose: "squad_feature",
        squad_id: squadId,
        days: 7,
        return_path: `/unimatch/${squadId}`,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Unable to start UPI boost.");
      setBoosting(false);
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !chatText.trim()) return;
    setSendingChat(true);
    try {
      const { error } = await supabase.from("collab_messages").insert({
        thread_type: "squad",
        thread_id: squadId,
        sender_id: user.id,
        body: chatText.trim(),
      });
      if (error) throw error;
      setChatText("");
      await loadSquad();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setSendingChat(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!squad) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="font-bold text-slate-900">Squad not found</p>
        <Link href="/unimatch" className="mt-3 inline-block text-sm font-semibold text-indigo-600">
          ← Back to UniMatch
        </Link>
      </div>
    );
  }

  const isFeatured =
    squad.is_featured &&
    (!squad.featured_until || new Date(squad.featured_until) > new Date());

  return (
    <div className="space-y-6">
      <Link
        href="/unimatch"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to UniMatch
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Brief */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                {squad.category}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                  squad.status === "open"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {squad.status}
              </span>
              {isFeatured && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  <Zap className="h-3.5 w-3.5" /> Featured Squad
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold text-slate-900">{squad.title}</h1>
            {squad.event_name && (
              <p className="mt-1 text-sm font-semibold text-indigo-600">{squad.event_name}</p>
            )}

            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {squad.description}
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Roles Needed
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {squad.roles_needed.map((r) => (
                    <span
                      key={r}
                      className="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Stack / Skills
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {squad.skills_needed.length > 0 ? (
                    squad.skills_needed.map((sk) => (
                      <span
                        key={sk}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {sk}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">Open to all stacks</span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-slate-400" />
                Target Team Size: <strong>{squad.team_size}</strong>
              </span>
              <span>Campus Scope: <strong>{squad.college_scope}</strong></span>
              {squad.deadline && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  Deadline: <strong>{new Date(squad.deadline).toLocaleDateString("en-IN")}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Squad Team Chat (Unlocked for Creator + Accepted Teammates) */}
          {isAcceptedMember && (
            <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-xs">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <MessageSquare className="h-5 w-5 text-indigo-600" />
                Squad Team Chat
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Private workspace for the squad creator and accepted teammates.
              </p>

              <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-4">
                {messages.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-6">
                    No messages yet — kick off your planning or share a GitHub repo / WhatsApp group!
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.sender_id === user?.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                      >
                        <span className="mb-1 text-[11px] font-semibold text-slate-500">
                          {mine ? "You" : m.sender?.full_name || "Teammate"} ·{" "}
                          {formatRelativeTime(m.created_at)}
                        </span>
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                            mine
                              ? "bg-indigo-600 text-white"
                              : "border border-slate-200 bg-white text-slate-800"
                          }`}
                        >
                          {m.body}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSendChat} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Write a message to your squad..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sendingChat}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          )}

          {/* Creator Applications Queue */}
          {isCreator && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-slate-900">
                Incoming Applications ({applications.length})
              </h2>
              {applications.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">
                  No applications yet. Share your squad link or boost it to the top of UniMatch!
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {applications.map((app) => (
                    <div
                      key={app.id}
                      className="rounded-xl border border-slate-200 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">
                            {app.applicant?.full_name || "Student"}
                          </span>
                          <span className="ml-2 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                            {app.role_applied}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                            app.status === "accepted"
                              ? "bg-emerald-100 text-emerald-800"
                              : app.status === "declined"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {app.status}
                        </span>
                      </div>

                      <p className="text-sm text-slate-700">{app.pitch}</p>

                      {app.applicant?.skills && app.applicant.skills.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {app.applicant.skills.map((sk) => (
                            <span
                              key={sk}
                              className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <div className="flex gap-2">
                          {app.applicant?.github_url && (
                            <a
                              href={app.applicant.github_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                            >
                              <Github className="h-3.5 w-3.5" /> GitHub
                            </a>
                          )}
                          {app.applicant?.linkedin_url && (
                            <a
                              href={app.applicant.linkedin_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                            >
                              <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                            </a>
                          )}
                        </div>
                        {app.status === "pending" && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => updateApplicationStatus(app.id, "declined")}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Decline
                            </button>
                            <button
                              type="button"
                              onClick={() => updateApplicationStatus(app.id, "accepted")}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              Accept to Squad
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Creator Controls OR Apply Box */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Squad Lead
            </p>
            <div className="mt-2.5 flex items-center gap-2">
              <span className="font-bold text-slate-900">
                {squad.creator?.full_name || "Campus Builder"}
              </span>
              {squad.creator?.is_verified && (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {squad.creator?.builder_role || "Builder"} ·{" "}
              {squad.creator?.college || "Delhi Campus"}
            </p>
            <div className="mt-3 flex gap-3">
              {squad.creator?.github_url && (
                <a
                  href={squad.creator.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <Github className="h-3.5 w-3.5" /> GitHub
                </a>
              )}
              {squad.creator?.linkedin_url && (
                <a
                  href={squad.creator.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  <Linkedin className="h-3.5 w-3.5" /> LinkedIn
                </a>
              )}
            </div>
          </div>

          {isCreator ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
              <h3 className="font-bold text-slate-900">Manage Your Squad</h3>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Recruiting Status
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["open", "filled", "closed"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => updateSquadStatus(st)}
                      className={`rounded-lg py-2 text-xs font-semibold capitalize ${
                        squad.status === st
                          ? "bg-slate-900 text-white"
                          : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {!isFeatured && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-xs font-bold text-amber-900 flex items-center gap-1">
                    <Zap className="h-4 w-4" /> Pin Squad to Top (7 Days)
                  </p>
                  <p className="mt-1 text-xs text-amber-800">
                    Get 3x faster teammate applications across all Delhi colleges for ₹49 via UPI.
                  </p>
                  <button
                    type="button"
                    disabled={boosting}
                    onClick={handleFeatureSquad}
                    className="mt-3 w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                  >
                    {boosting ? "Opening UPI Checkout..." : "Feature Squad · ₹49"}
                  </button>
                </div>
              )}
            </div>
          ) : myApplication ? (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Application Status
              </p>
              <p className="mt-1 text-lg font-bold capitalize text-slate-900">
                {myApplication.status}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Applied for <strong>{myApplication.role_applied}</strong>.{" "}
                {myApplication.status === "accepted"
                  ? "You're on the team — use the Squad Team Chat on the left!"
                  : "You'll unlock team chat once the squad lead accepts."}
              </p>
            </div>
          ) : squad.status === "open" ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="font-bold text-slate-900">Apply to Join This Squad</h3>
              <p className="mt-1 text-xs text-slate-500">
                Tell the lead what you can ship and drop a link to your best work.
              </p>
              <form onSubmit={handleApply} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Role Applying For
                  </label>
                  <select
                    value={roleApplied}
                    onChange={(e) => setRoleApplied(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                  >
                    {(squad.roles_needed.length > 0 ? squad.roles_needed : ["Collaborator"]).map(
                      (r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Short Pitch *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    placeholder="I've built 3 Next.js + AI apps, won DTU Hack last semester, and can own the frontend..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="h-4 w-4" /> Submit Application
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-100 p-5 text-center text-sm font-semibold text-slate-600">
              This squad is currently {squad.status}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
