"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { isProfileComplete } from "@/lib/constants";

export default function LegacyOAuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    let active = true;

    async function routeUser() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;
      if (!session?.user) {
        router.replace("/auth");
        return;
      }

      const { data: row } = await supabase
        .from("profiles")
        .select("role, college, linkedin_url, skills, is_verified")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!active) return;
      if (row?.role === "admin") {
        router.replace("/");
      } else if (!isProfileComplete(row)) {
        router.replace("/onboarding");
      } else if (!row?.is_verified) {
        router.replace("/verify");
      } else {
        router.replace("/unimatch");
      }
    }

    // Small delay lets Supabase finish consuming any OAuth URL hash/code cleanly
    const timer = setTimeout(routeUser, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [router]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
      <p className="text-sm font-medium text-slate-600">Finishing sign in...</p>
    </div>
  );
}
