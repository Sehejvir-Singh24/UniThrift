"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  MessageSquare,
  Send,
  Zap,
  Tag,
  Loader2,
  Trash2,
} from "lucide-react";
import {
  supabase,
  fetchPublicProfilesMap,
  startFamPayment,
  formatRelativeTime,
} from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import type { Product, ProductMessage } from "@/lib/types";

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const productId = params.id;

  const [product, setProduct] = useState<Product | null>(null);
  const [activePhoto, setActivePhoto] = useState(0);
  const [isSaved, setIsSaved] = useState(false);
  const [messages, setMessages] = useState<ProductMessage[]>([]);
  const [loading, setLoading] = useState(true);

  // Offer & Q&A inputs
  const [offerAmount, setOfferAmount] = useState("");
  const [offerNote, setOfferNote] = useState("");
  const [sendingOffer, setSendingOffer] = useState(false);
  const [chatBody, setChatBody] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [boosting, setBoosting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isSeller = Boolean(user && product && product.seller_id === user.id);

  const loadProduct = useCallback(async () => {
    setLoading(true);
    const { data: row } = await supabase
      .from("products")
      .select("*")
      .eq("id", productId)
      .maybeSingle();

    if (!row) {
      setProduct(null);
      setLoading(false);
      return;
    }

    const p = row as Product;
    const sellerMap = await fetchPublicProfilesMap([p.seller_id]);
    setProduct({ ...p, seller: sellerMap[p.seller_id] || null });

    if (user) {
      const { data: savedRow } = await supabase
        .from("saved_items")
        .select("id")
        .eq("user_id", user.id)
        .eq("product_id", productId)
        .maybeSingle();
      setIsSaved(Boolean(savedRow));

      // Load free buyer-seller Q&A thread (for buyer: own thread; for seller: all buyer threads on this item)
      let msgQuery = supabase
        .from("product_messages")
        .select("*")
        .eq("product_id", productId)
        .order("created_at", { ascending: true });

      if (p.seller_id !== user.id) {
        msgQuery = msgQuery.eq("buyer_id", user.id);
      }

      const { data: msgRows } = await msgQuery;
      const rawMsgs = (msgRows || []) as ProductMessage[];
      const senderMap = await fetchPublicProfilesMap(rawMsgs.map((m) => m.sender_id));
      setMessages(rawMsgs.map((m) => ({ ...m, sender: senderMap[m.sender_id] || null })));
    }

    setLoading(false);
  }, [productId, user]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  async function toggleSave() {
    if (!user) {
      router.push(`/auth?next=/marketplace/${productId}`);
      return;
    }
    if (isSaved) {
      const { error } = await supabase
        .from("saved_items")
        .delete()
        .eq("user_id", user.id)
        .eq("product_id", productId);
      if (!error) setIsSaved(false);
    } else {
      const { error } = await supabase
        .from("saved_items")
        .insert({ user_id: user.id, product_id: productId });
      if (!error) setIsSaved(true);
    }
  }

  async function handleSendOffer(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !product) {
      router.push(`/auth?next=/marketplace/${productId}`);
      return;
    }
    const amt = Number(offerAmount);
    if (!amt || amt <= 0) return;

    setSendingOffer(true);
    try {
      const { error } = await supabase.from("offers").insert({
        product_id: product.id,
        buyer_id: user.id,
        seller_id: product.seller_id,
        offer_amount: amt,
        message: offerNote.trim() || null,
        status: "Pending",
      });
      if (error) throw error;
      setOfferAmount("");
      setOfferNote("");
      setToast(`Offer of ₹${amt} sent to seller! Track responses in your Inbox.`);
      setTimeout(() => setToast(null), 4500);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to send offer.");
    } finally {
      setSendingOffer(false);
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !product || !chatBody.trim()) {
      if (!user) router.push(`/auth?next=/marketplace/${productId}`);
      return;
    }

    const buyerIdForThread = isSeller
      ? messages[messages.length - 1]?.buyer_id || user.id
      : user.id;

    setSendingChat(true);
    try {
      const { error } = await supabase.from("product_messages").insert({
        product_id: product.id,
        buyer_id: buyerIdForThread,
        seller_id: product.seller_id,
        sender_id: user.id,
        body: chatBody.trim(),
      });
      if (error) throw error;
      setChatBody("");
      await loadProduct();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSendingChat(false);
    }
  }

  async function handleStatusChange(nextStatus: "Available" | "Reserved" | "Sold") {
    const { error } = await supabase
      .from("products")
      .update({ status: nextStatus })
      .eq("id", productId);
    if (error) {
      alert(error.message);
      return;
    }
    await loadProduct();
  }

  async function handleDelete() {
    if (!confirm("Delete this listing permanently?")) return;
    const { error } = await supabase.from("products").delete().eq("id", productId);
    if (error) {
      alert(error.message);
      return;
    }
    router.push("/marketplace");
  }

  async function handleBoost() {
    setBoosting(true);
    try {
      await startFamPayment({
        purpose: "boost",
        product_id: productId,
        days: 3,
        return_path: `/marketplace/${productId}`,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Unable to start UPI boost.");
      setBoosting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="font-bold text-slate-900">Listing not found</p>
        <Link href="/marketplace" className="mt-3 inline-block text-sm font-semibold text-emerald-700">
          ← Back to Marketplace
        </Link>
      </div>
    );
  }

  const photos =
    product.image_urls && product.image_urls.length > 0
      ? product.image_urls
      : product.image_url
      ? [product.image_url]
      : [];

  const isAvailable = !product.status || product.status.toLowerCase() === "available";
  const isBoosted =
    product.is_boosted &&
    (!product.boosted_until || new Date(product.boosted_until) > new Date());

  return (
    <div className="space-y-6">
      <Link
        href="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Marketplace
      </Link>

      {toast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          {toast}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Photos */}
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {photos[activePhoto] ? (
              <img
                src={photos[activePhoto]}
                alt={product.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No photo uploaded
              </div>
            )}
            {isBoosted && (
              <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 shadow-sm">
                <Zap className="h-3.5 w-3.5" /> Boosted
              </span>
            )}
          </div>
          {photos.length > 1 && (
            <div className="flex gap-2">
              {photos.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActivePhoto(idx)}
                  className={`h-16 w-16 overflow-hidden rounded-xl border-2 ${
                    activePhoto === idx ? "border-emerald-600" : "border-transparent opacity-70"
                  }`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details + Actions */}
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      isAvailable
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {product.status || "Available"}
                  </span>
                  <span className="text-xs text-slate-500">
                    Posted {formatRelativeTime(product.created_at)}
                  </span>
                </div>
                <h1 className="mt-2 text-2xl font-bold text-slate-900">{product.title}</h1>
              </div>

              <button
                type="button"
                onClick={toggleSave}
                title={isSaved ? "Remove bookmark" : "Save item"}
                className={`rounded-xl border p-2.5 transition-colors ${
                  isSaved
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-white text-slate-500 hover:text-slate-900"
                }`}
              >
                <Bookmark className="h-5 w-5" fill={isSaved ? "currentColor" : "none"} />
              </button>
            </div>

            <div className="mt-3 flex items-baseline gap-3">
              <span className="text-3xl font-bold text-emerald-700">₹{product.price}</span>
              {product.original_price && product.original_price > product.price && (
                <span className="text-base text-slate-400 line-through">
                  ₹{product.original_price}
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-[11px] font-semibold uppercase text-slate-400">
                  Condition
                </span>
                <span className="text-sm font-bold text-slate-800">{product.condition || "Good"}</span>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="block text-[11px] font-semibold uppercase text-slate-400">
                  Category
                </span>
                <span className="text-sm font-bold text-slate-800">{product.category || "Campus"}</span>
              </div>
            </div>

            <p className="mt-4 whitespace-pre-line text-sm text-slate-700 leading-relaxed">
              {product.description || "No description provided."}
            </p>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                Seller: {product.seller?.full_name || "Campus Student"}
                {product.seller?.is_verified && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                )}
              </span>
              <span>{product.seller?.college || "Delhi Campus"}</span>
            </div>
          </div>

          {/* Seller Management OR Buyer Offer Box */}
          {isSeller ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="font-bold text-slate-900">Manage Your Listing</h2>
              <div className="grid grid-cols-3 gap-2">
                {(["Available", "Reserved", "Sold"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => handleStatusChange(st)}
                    className={`rounded-xl py-2 text-xs font-semibold ${
                      (product.status || "Available") === st
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              {!isBoosted && isAvailable && (
                <button
                  type="button"
                  disabled={boosting}
                  onClick={handleBoost}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60"
                >
                  <Zap className="h-4 w-4" />
                  {boosting ? "Opening UPI..." : "Boost Listing for 3 Days · ₹57"}
                </button>
              )}
              <button
                type="button"
                onClick={handleDelete}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" /> Delete Listing
              </button>
            </div>
          ) : isAvailable ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h2 className="flex items-center gap-2 font-bold text-slate-900">
                <Tag className="h-4 w-4 text-emerald-600" />
                Make an Offer (Free)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Propose your price and pick up in person on campus.
              </p>
              <form onSubmit={handleSendOffer} className="mt-3 space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="number"
                    required
                    min={1}
                    value={offerAmount}
                    onChange={(e) => setOfferAmount(e.target.value)}
                    placeholder={`₹${product.price}`}
                    className="w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={offerNote}
                    onChange={(e) => setOfferNote(e.target.value)}
                    placeholder="Optional note (e.g. Can pick up near canteen today)"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingOffer}
                  className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {sendingOffer ? "Sending Offer..." : "Send Offer"}
                </button>
              </form>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-100 p-5 text-center text-sm font-semibold text-slate-600">
              This item is currently {product.status?.toLowerCase()}.
            </div>
          )}

          {/* Free Pre-Purchase Q&A / Direct Chat */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="flex items-center gap-2 font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-emerald-600" />
              Ask the Seller (Free Direct Chat)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Ask about condition, specs, or meetup spot before buying — no upfront deposit required.
            </p>

            {user ? (
              <>
                <div className="mt-3 max-h-60 space-y-2.5 overflow-y-auto rounded-xl bg-slate-50 p-3">
                  {messages.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-400">
                      No messages yet. Ask a quick question below!
                    </p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.sender_id === user.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                        >
                          <span className="mb-0.5 text-[10px] font-semibold text-slate-500">
                            {mine ? "You" : m.sender?.full_name || "Student"} ·{" "}
                            {formatRelativeTime(m.created_at)}
                          </span>
                          <div
                            className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                              mine
                                ? "bg-emerald-600 text-white"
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
                    value={chatBody}
                    onChange={(e) => setChatBody(e.target.value)}
                    placeholder="Is this still available? Any scratches?"
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat}
                    className="inline-flex items-center rounded-xl bg-slate-900 px-3.5 py-2 text-white hover:bg-emerald-600 disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            ) : (
              <Link
                href={`/auth?next=/marketplace/${productId}`}
                className="mt-3 inline-flex items-center rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Sign in to chat with seller
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
