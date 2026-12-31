"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase";

function FamStatusInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const txnid = searchParams.get("txnid");

  const [state, setState] = useState<"checking" | "success" | "manual" | "failed">("checking");
  const [message, setMessage] = useState("Please keep this tab open while we confirm your UPI payment.");

  useEffect(() => {
    if (!txnid) {
      setState("failed");
      setMessage("Payment reference is missing.");
      return;
    }

    let cancelled = false;

    async function poll() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        router.replace(`/auth?next=${encodeURIComponent(`/payments/fam-status?txnid=${txnid}`)}`);
        return;
      }

      for (let attempt = 0; attempt < 36; attempt++) {
        if (cancelled) return;
        const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-fam-payment`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
            apikey: SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ txnid }),
        });

        const payload = await res.json().catch(() => ({}));
        if (payload.payment) {
          const payment = payload.payment;
          const meta = payment.metadata || {};
          if (payment.status === "success") {
            setState("success");
            setMessage("Payment confirmed! Redirecting you now...");
            const dest =
              meta.return_path ||
              (payment.purpose === "squad_feature"
                ? `/unimatch/${meta.squad_id || ""}`
                : "/marketplace");
            setTimeout(() => router.replace(dest), 1200);
            return;
          }
          if (payment.status === "manual_review") {
            setState("manual");
            setMessage(
              "Payment received and flagged for quick admin check. Keep your UTR handy."
            );
            return;
          }
          setState("failed");
          setMessage(payment.failure_reason || "Payment was not completed.");
          return;
        }

        if (!payload.pending) {
          setState("failed");
          setMessage(payload.error || "Unable to verify payment.");
          return;
        }

        await new Promise((r) => setTimeout(r, 4000));
      }

      if (!cancelled) {
        setState("manual");
        setMessage("Still waiting on bank confirmation. Reopen this page in a minute.");
      }
    }

    poll();
    return () => {
      cancelled = true;
    };
  }, [txnid, router]);

  return (
    <div className="mx-auto max-w-md py-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {state === "checking" && (
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-indigo-600" />
        )}
        {state === "success" && (
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        )}
        {(state === "manual" || state === "failed") && (
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
        )}

        <h1 className="mt-4 text-xl font-bold text-slate-900">
          {state === "checking"
            ? "Confirming UPI Payment"
            : state === "success"
            ? "Payment Confirmed"
            : state === "manual"
            ? "Pending Manual Review"
            : "Payment Not Completed"}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>

        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Back to UniThrift
        </Link>
      </div>
    </div>
  );
}

export default function FamStatusPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
        </div>
      }
    >
      <FamStatusInner />
    </Suspense>
  );
}
