"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Handshake, MessageSquare, Send, Loader2, CheckCircle2 } from "lucide-react";
import { supabase, fetchPublicProfilesMap, formatRelativeTime, getInitials } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import type { CollabMessage, UniMatchConnection } from "@/lib/types";

export default function UniMatchConnectionsPage() {
  const { user, loading: authLoading } = useAuth();
  const [connections, setConnections] = useState<UniMatchConnection[]>([]);
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [messages, setMessages] = useState<CollabMessage[]>([]);
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadConnections = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("unimatch_matches")
      .select("*")
      .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
      .order("created_at", { ascending: false });

    const raw = (data || []) as UniMatchConnection[];
    const peerIds = raw.map((m) => (m.user1_id === user.id ? m.user2_id : m.user1_id));
    const map = await fetchPublicProfilesMap(peerIds);

    const hydrated = raw.map((m) => {
      const peerId = m.user1_id === user.id ? m.user2_id : m.user1_id;
      return { ...m, peer: map[peerId] || null };
    });

    setConnections(hydrated);
    if (!activeMatchId && hydrated.length > 0) {
      setActiveMatchId(hydrated[0].id);
    }
    setLoading(false);
  }, [user, activeMatchId]);

  useEffect(() => {
    if (user) loadConnections();
    else if (!authLoading) setLoading(false);
  }, [user, authLoading, loadConnections]);

  const loadThread = useCallback(async (matchId: string) => {
    const { data } = await supabase
      .from("collab_messages")
      .select("*")
      .eq("thread_type", "match")
      .eq("thread_id", matchId)
      .order("created_at", { ascending: true });

    const raw = (data || []) as CollabMessage[];
    const map = await fetchPublicProfilesMap(raw.map((m) => m.sender_id));
    setMessages(raw.map((m) => ({ ...m, sender: map[m.sender_id] || null })));
  }, []);

  useEffect(() => {
    if (activeMatchId) loadThread(activeMatchId);
  }, [activeMatchId, loadThread]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !activeMatchId || !body.trim()) return;
    setSending(true);
    try {
      const { error } = await supabase.from("collab_messages").insert({
        thread_type: "match",
        thread_id: activeMatchId,
        sender_id: user.id,
        body: body.trim(),
      });
      if (error) throw error;
      setBody("");
      await loadThread(activeMatchId);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <Handshake className="mx-auto h-10 w-10 text-indigo-600" />
        <h1 className="mt-3 text-xl font-bold text-slate-900">Sign in to see your connections</h1>
        <p className="mt-1 text-sm text-slate-600">
          When you and another campus student both swipe right to team up, your chat unlocks here.
        </p>
        <Link
          href="/auth?next=/unimatch/connections"
          className="mt-5 inline-flex items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const activeConnection = connections.find((c) => c.id === activeMatchId) || null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Your Connections 🤝</h1>
        <p className="mt-1 text-sm text-slate-600">
          Mutual right-swipes from UniMatch Discover — coordinate hackathons, case comps, fests, or coffee chats.
        </p>
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : connections.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Handshake className="mx-auto h-10 w-10 text-indigo-400" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">No mutual connections yet</h2>
          <p className="mt-1 text-sm text-slate-500">
            Swipe right on students you want to team up with on Discover — once they swipe right too, direct chat unlocks here.
          </p>
          <Link
            href="/unimatch"
            className="mt-5 inline-flex items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Back to Swipe Deck
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Connections List */}
          <div className="space-y-2.5 lg:col-span-4">
            {connections.map((conn) => {
              const active = conn.id === activeMatchId;
              return (
                <button
                  key={conn.id}
                  type="button"
                  onClick={() => setActiveMatchId(conn.id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                    active
                      ? "border-indigo-400 bg-indigo-50/70 shadow-xs"
                      : "border-slate-200 bg-white hover:border-indigo-200"
                  }`}
                >
                  {conn.peer?.avatar_url ? (
                    <img
                      src={conn.peer.avatar_url}
                      alt=""
                      className="h-11 w-11 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                      {getInitials(conn.peer?.full_name)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {conn.peer?.full_name || "Campus Student"}
                      </span>
                      {conn.peer?.is_verified && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {conn.peer?.college || conn.peer?.stream || "Delhi Campus"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Chat Workspace */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 lg:col-span-8 flex flex-col">
            {activeConnection ? (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div>
                    <h2 className="font-bold text-slate-900">
                      {activeConnection.peer?.full_name || "Campus Teammate"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      {activeConnection.peer?.builder_role || activeConnection.peer?.stream || "Campus Builder"} ·{" "}
                      {activeConnection.peer?.college || "Delhi Campus"}
                    </p>
                  </div>
                  <MessageSquare className="h-5 w-5 text-indigo-600" />
                </div>

                {activeConnection.icebreaker_prompt && (
                  <div className="mt-3 rounded-xl bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-900">
                    <strong>Icebreaker:</strong> {activeConnection.icebreaker_prompt}
                  </div>
                )}

                <div className="mt-4 flex-1 min-h-[260px] max-h-[380px] space-y-2.5 overflow-y-auto rounded-2xl bg-slate-50 p-4">
                  {messages.length === 0 ? (
                    <p className="py-10 text-center text-xs text-slate-400">
                      Start the conversation — pitch a competition, startup idea, or campus meetup!
                    </p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.sender_id === user?.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                        >
                          <span className="mb-0.5 text-[10px] font-semibold text-slate-400">
                            {mine ? "You" : m.sender?.full_name || "Teammate"} ·{" "}
                            {formatRelativeTime(m.created_at)}
                          </span>
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm ${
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

                <form onSubmit={handleSend} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Say hi and share what you're building or competing in..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
