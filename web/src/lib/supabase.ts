import { createClient } from "@supabase/supabase-js";
import type { PublicProfile } from "./types";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://bwhvbynmqubjwgonsywd.supabase.co";

export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_rDDTMnU-KaDG941KB0gaYA_5dHnXX1G";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

/**
 * Fetch public profiles safely (prefers public_profiles view; falls back gracefully
 * if the v2 SQL migration hasn't been executed on the DB yet).
 */
export async function fetchPublicProfilesMap(
  userIds: string[]
): Promise<Record<string, PublicProfile>> {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return {};

  const { data, error } = await supabase
    .from("public_profiles")
    .select("*")
    .in("id", uniqueIds);

  if (!error && data) {
    return Object.fromEntries(data.map((p) => [p.id, p as PublicProfile]));
  }

  // Fallback for pre-migration DB
  const { data: fallback } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_url, college, major, year_of_study, is_verified, bio, created_at")
    .in("id", uniqueIds);

  if (!fallback) return {};
  return Object.fromEntries(
    fallback.map((p) => [
      p.id,
      {
        ...p,
        headline: null,
        builder_role: null,
        skills: [],
        open_to: [],
        github_url: null,
        linkedin_url: null,
        portfolio_url: null,
        projects: [],
        availability_status: "open",
      } as PublicProfile,
    ])
  );
}

/**
 * Compress image client-side before uploading to Supabase Storage.
 */
export async function compressImage(
  file: File,
  maxDim = 1200,
  quality = 0.78
): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            resolve(
              new File(
                [blob],
                file.name.replace(/\.[^/.]+$/, "") + ".jpg",
                { type: "image/jpeg" }
              )
            );
          },
          "image/jpeg",
          quality
        );
      };
      img.onerror = () => resolve(file);
      img.src = String(e.target?.result || "");
    };
    reader.onerror = () => resolve(file);
    reader.readAsDataURL(file);
  });
}

export async function uploadStorageFile(
  bucket: "product_images" | "avatars" | "id_cards",
  userId: string,
  file: File
): Promise<{ path: string; publicUrl: string }> {
  const prepared = await compressImage(file);
  const ext = prepared.name.split(".").pop() || "jpg";
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, prepared, { upsert: true, contentType: prepared.type });

  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
}

/**
 * Start a server-verified FamGateway UPI payment via Supabase Edge Function.
 */
export async function startFamPayment(payload: Record<string, unknown>) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new Error("Please sign in before making a payment.");

  const res = await fetch(`${SUPABASE_URL}/functions/v1/create-fam-payment`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
      apikey: SUPABASE_ANON_KEY,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.checkout_url) {
    throw new Error(data.error || "Unable to start UPI checkout.");
  }
  window.location.assign(data.checkout_url);
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

export function getInitials(name?: string | null): string {
  if (!name) return "ST";
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}
