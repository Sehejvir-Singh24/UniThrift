"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ShoppingBag, Plus, Search, Zap, CheckCircle2 } from "lucide-react";
import { supabase, fetchPublicProfilesMap, formatRelativeTime } from "@/lib/supabase";
import { MARKETPLACE_CATEGORIES } from "@/lib/constants";
import type { Product } from "@/lib/types";

export default function MarketplacePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [under500, setUnder500] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const { data } = await supabase
        .from("products")
        .select("*")
        .or("status.is.null,status.ilike.available")
        .order("is_boosted", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(60);

      if (!active) return;
      const raw = (data || []) as Product[];
      const sellerMap = await fetchPublicProfilesMap(raw.map((p) => p.seller_id));
      if (!active) return;

      setProducts(raw.map((p) => ({ ...p, seller: sellerMap[p.seller_id] || null })));
      setLoading(false);
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (under500 && Number(p.price) >= 500) return false;
      if (category !== "All") {
        const cat = (p.category || "").toLowerCase();
        const target = category.toLowerCase().split(" ")[0];
        if (!cat.includes(target)) return false;
      }
      if (!q) return true;
      return `${p.title} ${p.description || ""} ${p.category || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, search, category, under500]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 mb-2">
            <ShoppingBag className="h-3.5 w-3.5" />
            UniThrift · Campus Marketplace
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Buy &amp; Sell Campus Essentials
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            100% free to list &amp; chat directly with campus sellers. Zero hidden fees.
          </p>
        </div>

        <Link
          href="/marketplace/sell"
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Sell an Item (Free)
        </Link>
      </div>

      {/* Search & Filter Row */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search calculators, textbooks, cycles, laptops..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setUnder500((v) => !v)}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors self-start ${
            under500
              ? "bg-emerald-600 text-white"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          Under ₹500
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {["All", ...MARKETPLACE_CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              category === cat
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <ShoppingBag className="mx-auto h-9 w-9 text-emerald-500" />
          <h3 className="mt-3 text-base font-bold text-slate-900">No items match your filter</h3>
          <p className="mt-1 text-sm text-slate-500">
            Have an old textbook, calculator, or gadget? List it in 30 seconds for free.
          </p>
          <Link
            href="/marketplace/sell"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" /> Sell an Item
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((product) => {
            const img = product.image_urls?.[0] || product.image_url;
            const isBoosted =
              product.is_boosted &&
              (!product.boosted_until || new Date(product.boosted_until) > new Date());
            return (
              <Link
                key={product.id}
                href={`/marketplace/${product.id}`}
                className={`group overflow-hidden rounded-2xl border bg-white transition-all hover:shadow-md ${
                  isBoosted
                    ? "border-amber-300 ring-1 ring-amber-200/60"
                    : "border-slate-200 hover:border-emerald-300"
                }`}
              >
                <div className="relative aspect-square bg-slate-100">
                  {img ? (
                    <img
                      src={img}
                      alt={product.title}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      No image
                    </div>
                  )}
                  {isBoosted && (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow-sm">
                      <Zap className="h-3 w-3" /> Boosted
                    </span>
                  )}
                </div>
                <div className="p-3.5">
                  <h3 className="truncate text-sm font-bold text-slate-900">{product.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {product.condition || "Good"} · {formatRelativeTime(product.created_at)}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-base font-bold text-emerald-700">₹{product.price}</span>
                    {product.original_price && product.original_price > product.price && (
                      <span className="text-xs text-slate-400 line-through">
                        ₹{product.original_price}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-1 text-[11px] text-slate-500 truncate">
                    <span className="truncate">{product.seller?.full_name || "Campus Seller"}</span>
                    {product.seller?.is_verified && (
                      <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-600" />
                    )}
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
