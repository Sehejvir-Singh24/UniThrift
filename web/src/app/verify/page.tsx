"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Rocket,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  supabase,
  uploadStorageFile,
} from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { isProfileComplete } from "@/lib/constants";

function CollegeEmailOtpCard({
  compact = false,
  onVerified,
}: {
  compact?: boolean;
  onVerified: () => Promise<void>;
}) {
  const { session } = useAuth();
  const [collegeEmail, setCollegeEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function getAccessToken(): Promise<string> {
    if (session?.access_token) return session.access_token;
    const {
      data: { session: freshSession },
    } = await supabase.auth.getSession();
    if (!freshSession?.access_token) {
      throw new Error("Your session expired. Please sign in again.");
    }
    return freshSession.access_token;
  }

  async function sendOtp() {
    setError(null);
    setInfo(null);
    const cleanEmail = collegeEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid institutional college email address.");
      return;
    }

    setSending(true);
    try {
      const accessToken = await getAccessToken();
      const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-college-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          action: "send",
          college_email: cleanEmail,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error ||
            data.message ||
            "Could not send verification code. Check your institutional email."
        );
      }

      setCodeSent(true);
      setInfo(
        data.message ||
          `We sent a 6-digit verification code to ${cleanEmail}. Check your inbox or spam folder.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to send verification code."
      );
    } finally {
      setSending(false);
    }
  }

  function handleSendOtpSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendOtp();
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanOtp = otp.trim();
    if (cleanOtp.length !== 6) {
      setError("Please enter the 6-digit code sent to your college email.");
      return;
    }

    setVerifying(true);
    try {
      const accessToken = await getAccessToken();
      const res = await fetch(`${SUPABASE_URL}/functions/v1/verify-college-email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({
          action: "verify",
          college_email: collegeEmail.trim().toLowerCase(),
          otp: cleanOtp,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || data.message || "Invalid or expired 6-digit code."
        );
      }

      await onVerified();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to verify OTP code."
      );
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white ${
        compact ? "p-5" : "p-6"
      } shadow-xs`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
            <Sparkles className="h-3 w-3" />
            Instant Approval
          </span>
          <h2 className="mt-2 text-lg font-bold text-slate-900">
            {compact
              ? "Have a College Email? Verify Instantly Instead"
              : "Option 2: Instant Verification via College Email OTP"}
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Works with institutional emails like{" "}
            <span className="font-medium text-slate-700">@ipu.ac.in</span>,{" "}
            <span className="font-medium text-slate-700">@du.ac.in</span>,{" "}
            <span className="font-medium text-slate-700">@mait.ac.in</span>,{" "}
            <span className="font-medium text-slate-700">@msit.in</span>,{" "}
            <span className="font-medium text-slate-700">@vips.edu</span>,{" "}
            <span className="font-medium text-slate-700">@dtu.ac.in</span>, etc.
          </p>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{info}</span>
        </div>
      )}

      {!codeSent ? (
        <form onSubmit={handleSendOtpSubmit} className="mt-4 space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Institutional College Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={collegeEmail}
                onChange={(e) => setCollegeEmail(e.target.value)}
                placeholder="student@ipu.ac.in or name@du.ac.in"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={sending}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
          >
            {sending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending 6-Digit Code...
              </>
            ) : (
              <>
                Send 6-Digit Code
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="mt-4 space-y-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Enter 6-Digit Code
              </label>
              <button
                type="button"
                onClick={() => {
                  setCodeSent(false);
                  setOtp("");
                  setError(null);
                  setInfo(null);
                }}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Change email
              </button>
            </div>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="123456"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm font-mono tracking-[0.25em] focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={verifying || otp.trim().length !== 6}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-60"
            >
              {verifying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Verify &amp; Unlock Account
                </>
              )}
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={() => void sendOtp()}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {sending ? "Sending..." : "Resend"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function VerifyPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();

  const [enrollmentNumber, setEnrollmentNumber] = useState("");
  const [idFile, setIdFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState(false);
  const [idError, setIdError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?next=/verify");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (profile?.enrollment_number && !enrollmentNumber) {
      setEnrollmentNumber(profile.enrollment_number);
    }
  }, [profile?.enrollment_number, enrollmentNumber]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    setIdError(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setIdFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  }

  async function handleIdSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!idFile) {
      setIdError("Please choose a photo of your College ID or Admit Card.");
      return;
    }

    setUploadingId(true);
    setIdError(null);
    try {
      const { path } = await uploadStorageFile("id_cards", user.id, idFile);
      const { error } = await supabase
        .from("profiles")
        .update({
          id_url: path,
          enrollment_number: enrollmentNumber.trim() || null,
          verification_status: "pending",
          unimatch_verification_status: "pending",
          verification_feedback: null,
        })
        .eq("id", user.id);

      if (error) throw error;
      await refreshProfile();
    } catch (err) {
      setIdError(
        err instanceof Error ? err.message : "Failed to upload College ID."
      );
    } finally {
      setUploadingId(false);
    }
  }

  async function handleRefreshStatus() {
    setRefreshing(true);
    setRefreshNote(null);
    try {
      await refreshProfile();
      setRefreshNote("Status refreshed.");
      setTimeout(() => setRefreshNote(null), 2500);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleEmailVerified() {
    await refreshProfile();
    router.replace("/unimatch");
  }

  if (authLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <h1 className="text-xl font-bold text-slate-900">
          Sign in to verify your student status
        </h1>
        <Link
          href="/auth?next=/verify"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Go to Sign In <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const unimatchVerificationStatus = (
    profile as
      | (NonNullable<typeof profile> & {
          unimatch_verification_status?: string | null;
        })
      | null
  )?.unimatch_verification_status;

  const isVerified = Boolean(profile?.is_verified || profile?.role === "admin");
  const isPending =
    !isVerified &&
    (profile?.verification_status === "pending" ||
      unimatchVerificationStatus === "pending");
  const isRejected =
    !isVerified &&
    !isPending &&
    (profile?.verification_status === "rejected" ||
      unimatchVerificationStatus === "rejected");

  const profileIncomplete =
    Boolean(profile) &&
    profile?.role !== "admin" &&
    !isProfileComplete(profile);

  return (
    <div className="mx-auto max-w-2xl space-y-5 py-2 sm:py-6">
      {/* Gentle banner if profile isn't complete yet (no redirect loop) */}
      {profileIncomplete && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
            <span>
              Your campus profile is still missing a few required details
              (college, LinkedIn URL, or skills). Complete it so teammates can
              discover you once verified.
            </span>
          </div>
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Complete Profile <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* State 1: Verified */}
      {isVerified ? (
        <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verified Campus Student
          </span>
          <h1 className="mt-3 text-2xl font-bold text-slate-900">
            You&apos;re verified &amp; ready to go!
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Your verified student badge is live across UniMatch squads,
            collaborations, and the UniThrift marketplace.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/unimatch"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              <Rocket className="h-4 w-4" />
              Enter UniMatch
            </Link>
            <Link
              href="/marketplace"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <ShoppingBag className="h-4 w-4 text-emerald-600" />
              Explore UniThrift
            </Link>
          </div>
        </div>
      ) : isPending ? (
        /* State 2: Pending Review */
        <div className="space-y-5">
          <div className="rounded-2xl border border-amber-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                  <Clock className="h-6 w-6" />
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                    Pending Admin Review
                  </span>
                  <h1 className="mt-1.5 text-2xl font-bold text-slate-900">
                    Verification Under Review
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-600">
                    We&apos;ve received your College ID privately. Our student
                    verification team is reviewing it now so UniMatch &amp;
                    UniThrift stay strictly student-only.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={refreshing}
                onClick={handleRefreshStatus}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Checking Status..." : "Refresh Status"}
              </button>
              <Link
                href="/marketplace"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Browse Marketplace Meanwhile
              </Link>
              {refreshNote && (
                <span className="text-xs font-medium text-emerald-700">
                  {refreshNote}
                </span>
              )}
            </div>
          </div>

          {/* Instant OTP alternative while pending */}
          <CollegeEmailOtpCard compact onVerified={handleEmailVerified} />
        </div>
      ) : (
        /* State 3: Unverified or Rejected */
        <>
          <div className="text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Closed Campus Verification Gate
            </div>
            <h1 className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Verify Your Student Status
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              One-time student check to unlock UniMatch discovery, squad
              applications, campus chat, and selling on UniThrift.
            </p>
          </div>

          {isRejected && (
            <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <AlertCircle className="h-5 w-5 mt-0.5 shrink-0 text-red-600" />
              <div>
                <p className="font-bold">Previous Verification Rejected</p>
                <p className="mt-0.5 text-xs text-red-700">
                  {profile?.verification_feedback ||
                    "Your previous ID submission couldn't be verified. Please upload a clearer photo of your College ID / Admit Card or verify instantly via college email."}
                </p>
              </div>
            </div>
          )}

          {/* Collapsible Safety Guarantee */}
          <details className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-900">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                Why do we verify Student IDs? (Closed Campus Safety Guarantee)
              </span>
              <ChevronDown className="h-4 w-4 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">
              <p>
                • <strong>Real students only:</strong> Every member on UniMatch
                and every seller on UniThrift is a verified Delhi-NCR college
                student — no bots, fake accounts, or outside scammers.
              </p>
              <p>
                • <strong>100% private storage:</strong> Your College ID or
                Admit Card is uploaded to a private storage bucket accessible
                strictly to verification admins and is never displayed on your
                public profile.
              </p>
              <p>
                • <strong>Fast unlock:</strong> Use your college email for
                instant OTP verification, or upload your ID card if your GGSIPU
                / DU college doesn&apos;t issue student email IDs.
              </p>
            </div>
          </details>

          {/* Option 1: Upload College ID / Admit Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
              Recommended for GGSIPU &amp; DU colleges without college emails
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900">
              Option 1: Upload College ID / Admit Card
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Upload a clear photo of your student ID card, fee receipt, or
              university admit card showing your name and college.
            </p>

            {idError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{idError}</span>
              </div>
            )}

            <form onSubmit={handleIdSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Enrollment / Roll Number (Optional)
                </label>
                <input
                  type="text"
                  value={enrollmentNumber}
                  onChange={(e) => setEnrollmentNumber(e.target.value)}
                  placeholder="e.g. 04214802723 or DU Roll No."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  College ID / Admit Card Image{" "}
                  <span className="text-red-500">*</span>
                </label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-5 text-center hover:border-indigo-300 hover:bg-indigo-50/30 transition-colors">
                  {previewUrl ? (
                    <div className="space-y-2">
                      <img
                        src={previewUrl}
                        alt="ID card preview"
                        className="mx-auto max-h-56 rounded-xl border border-slate-200 object-contain shadow-xs"
                      />
                      <p className="text-xs font-semibold text-indigo-600">
                        {idFile?.name} — Tap to choose a different photo
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-600">
                        <Upload className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        Click to upload ID card photo
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        JPG, PNG or WEBP · Compressed automatically before upload
                      </p>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={uploadingId || !idFile}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
              >
                {uploadingId ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading Privately...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Submit ID for Verification
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Option 2: Instant College Email OTP */}
          <CollegeEmailOtpCard onVerified={handleEmailVerified} />
        </>
      )}
    </div>
  );
}
