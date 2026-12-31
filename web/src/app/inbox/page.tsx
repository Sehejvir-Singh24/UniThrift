"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  MessageSquare,
  Rocket,
  Tag,
  Send,
  Loader2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { supabase, fetchPublicProfilesMap, formatRelativeTime } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import type {
  CollabInvite,
  CollabMessage,
  ProductOffer,
  SquadApplication,
  Squad,
  Product,
} from "@/lib/types";

export default function InboxPage() {
  const { user, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<"invites" | "squads" | "offers">("invites");
  const [loading, setLoading] = useState(true);

  const [invites, setInvites] = useState<CollabInvite[]>([]);
  const [activeInviteId, setActiveInviteId] = useState<string | null>(null);
  const [inviteMessages, setInviteMessages] = useState<CollabMessage[]>([]);
  const [replyBody, setReplyBody] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  const [applications, setApplications] = useState<SquadApplication[]>([]);
  const [offers, setOffers] = useState<ProductOffer[]>([]);

  const loadInbox = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [invRes, appRes, offRes] = await Promise.all([
      supabase
        .from("collab_invites")
        .select("*")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order("created_at", { ascending: false }),
      supabase
        .from("squad_applications")
        .select("*, squad:squads(*)")
        .eq("applicant_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("offers")
        .select("*, product:products(*)")
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .order("created_at", { ascending: false }),
    ]);

    const rawInvites = (invRes.data || []) as CollabInvite[];
    const rawOffers = (offRes.data || []) as (ProductOffer & { product?: Product })[];

    const profileIds = [
      ...rawInvites.flatMap((i) => [i.sender_id, i.receiver_id]),
      ...rawOffers.flatMap((o) => [o.buyer_id, o.seller_id]),
    ];
    const profileMap = await fetchPublicProfilesMap(profileIds);

    setInvites(
      rawInvites.map((i) => ({
        ...i,
        sender: profileMap[i.sender_id] || null,
        receiver: profileMap[i.receiver_id] || null,
      }))
    );

    setApplications(
      ((appRes.data || []) as (SquadApplication & { squad?: Squad })[]).map((a) => ({
        ...a,
      }))
    );

    setOffers(
      rawOffers.map((o) => ({
        ...o,
        buyer: profileMap[o.buyer_id] || null,
        seller: profileMap[o.seller_id] || null,
      }))
    );

    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (user) loadInbox();
    else if (!authLoading) setLoading(false);
  }, [user, authLoading, loadInbox]);

  const loadInviteThread = useCallback(async (inviteId: string) => {
    setActiveInviteId(inviteId);
    const { data } = await supabase
      .from("collab_messages")
      .select("*")
      .eq("thread_type", "invite")
      .eq("thread_id", inviteId)
      .order("created_at", { ascending: true });

    const raw = (data || []) as CollabMessage[];
    const map = await fetchPublicProfilesMap(raw.map((m) => m.sender_id));
    setInviteMessages(raw.map((m) => ({ ...m, sender: map[m.sender_id] || null })));
  }, []);

  async function respondInvite(id: string, status: "accepted" | "declined") {
    const { error } = await supabase
      .from("collab_invites")
      .update({ status })
      .eq("id", id);
    if (error) {
      alert(error.message);
      return;
    }
    await loadInbox();
    if (status === "accepted") {
      await loadInviteThread(id);
    }
  }

  async function sendInviteMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !activeInviteId || !replyBody.trim()) return;
    setSendingReply(true);
    try {
      const { error } = await supabase.from("collab_messages").insert({
        thread_type: "invite",
        thread_id: activeInviteId,
        sender_id: user.id,
        body: replyBody.trim(),
      });
      if (error) throw error;
      setReplyBody("");
      await loadInviteThread(activeInviteId);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSendingReply(false);
    }
  }

  async function respondOffer(offerId: string, status: "Accepted" | "Rejected") {
    const { error } = await supabase
      .from("offers")
      .update({ status })
      .eq("id", offerId);
    if (error) {
      alert(error.message);
      return;
    }
    await loadInbox();
  }

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Sign in to open your Inbox</h1>
        <p className="mt-2 text-sm text-slate-600">
          Manage teammate invites, squad applications, and marketplace offers in one place.
        </p>
        <Link
          href="/auth?next=/inbox"
          className="mt-5 inline-flex items-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Inbox</h1>
        <p className="mt-1 text-sm text-slate-600">
          Collab invites, squad applications, and marketplace offers.
        </p>
      </div>

      <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setTab("invites")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === "invites" ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          Collab Invites ({invites.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("squads")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === "squads" ? "bg-indigo-600 text-white" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Rocket className="h-4 w-4" />
          Squad Applications ({applications.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("offers")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === "offers" ? "bg-emerald-600 text-white" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Tag className="h-4 w-4" />
          Market Offers ({offers.length})
        </button>
      </div>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      ) : tab === "invites" ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            {invites.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No collaboration invites yet. Explore the{" "}
                <Link href="/unimatch" className="font-semibold text-indigo-600 hover:underline">
                  Teammate Directory
                </Link>{" "}
                to invite builders.
              </div>
            ) : (
              invites.map((inv) => {
                const isIncoming = inv.receiver_id === user?.id;
                const peer = isIncoming ? inv.sender : inv.receiver;
                return (
                  <div
                    key={inv.id}
                    className={`rounded-2xl border bg-white p-4 space-y-2.5 ${
                      activeInviteId === inv.id ? "border-indigo-400 ring-1 ring-indigo-200" : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                          {isIncoming ? "Incoming" : "Sent"} · {inv.purpose}
                        </span>
                        <h3 className="font-bold text-slate-900">
                          {peer?.full_name || "Campus Builder"}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                          inv.status === "accepted"
                            ? "bg-emerald-100 text-emerald-800"
                            : inv.status === "declined"
                            ? "bg-red-100 text-red-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>

                    <p className="text-sm text-slate-700">{inv.message}</p>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="text-xs text-slate-400">
                        {formatRelativeTime(inv.created_at)}
                      </span>
                      <div className="flex gap-2">
                        {isIncoming && inv.status === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() => respondInvite(inv.id, "declined")}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Decline
                            </button>
                            <button
                              type="button"
                              onClick={() => respondInvite(inv.id, "accepted")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Accept &amp; Chat
                            </button>
                          </>
                        )}
                        {inv.status === "accepted" && (
                          <button
                            type="button"
                            onClick={() => loadInviteThread(inv.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            <MessageSquare className="h-3.5 w-3.5" /> Open Chat
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Direct Collab Chat Panel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 h-fit">
            <h2 className="font-bold text-slate-900">Direct Collab Chat</h2>
            {!activeInviteId ? (
              <p className="mt-2 text-sm text-slate-500">
                Select an accepted collaboration invite to chat directly and share GitHub/WhatsApp details.
              </p>
            ) : (
              <>
                <div className="mt-3 max-h-80 space-y-2.5 overflow-y-auto rounded-xl bg-slate-50 p-3">
                  {inviteMessages.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      Chat unlocked! Say hi and coordinate your project.
                    </p>
                  ) : (
                    inviteMessages.map((m) => {
                      const mine = m.sender_id === user?.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                        >
                          <span className="mb-0.5 text-[10px] font-semibold text-slate-500">
                            {mine ? "You" : m.sender?.full_name || "Teammate"}
                          </span>
                          <div
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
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
                <form onSubmit={sendInviteMessage} className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply}
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-white hover:bg-indigo-700 disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      ) : tab === "squads" ? (
        <div className="space-y-3">
          {applications.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              You haven&apos;t applied to any squads yet.{" "}
              <Link href="/unimatch" className="font-semibold text-indigo-600 hover:underline">
                Browse open squads
              </Link>
              .
            </div>
          ) : (
            applications.map((app) => (
              <Link
                key={app.id}
                href={`/unimatch/${app.squad_id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 hover:border-indigo-300"
              >
                <div>
                  <h3 className="font-bold text-slate-900">
                    {app.squad?.title || "Campus Squad"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Role: <strong>{app.role_applied}</strong> · Applied{" "}
                    {formatRelativeTime(app.created_at)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                    app.status === "accepted"
                      ? "bg-emerald-100 text-emerald-800"
                      : app.status === "declined"
                      ? "bg-red-100 text-red-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {app.status}
                </span>
              </Link>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {offers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No marketplace offers yet.
            </div>
          ) : (
            offers.map((offer) => {
              const isSeller = offer.seller_id === user?.id;
              return (
                <div
                  key={offer.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div>
                    <span className="text-[11px] font-bold uppercase text-emerald-700">
                      {isSeller ? "Received Offer" : "Sent Offer"}
                    </span>
                    <Link
                      href={`/marketplace/${offer.product_id}`}
                      className="block font-bold text-slate-900 hover:underline"
                    >
                      {offer.product?.title || "Marketplace Item"} — ₹{offer.offer_amount}
                    </Link>
                    {offer.message && (
                      <p className="text-xs text-slate-600 mt-0.5">&ldquo;{offer.message}&rdquo;</p>
                    )}
                    <p className="text-xs text-slate-400 mt-1">
                      {isSeller
                        ? `From ${offer.buyer?.full_name || "Buyer"}`
                        : `To ${offer.seller?.full_name || "Seller"}`}{" "}
                      · {formatRelativeTime(offer.created_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${
                        offer.status === "Accepted"
                          ? "bg-emerald-100 text-emerald-800"
                          : offer.status === "Rejected"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {offer.status}
                    </span>
                    {isSeller && offer.status === "Pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => respondOffer(offer.id, "Rejected")}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => respondOffer(offer.id, "Accepted")}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Accept
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
