"use client";

import { useState } from "react";
import { Bug, X, CheckCircle2, Loader2, Send } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";

type BugType = "bug" | "ui_bug" | "feature_request" | "help";

const REPORT_TYPES: { value: BugType; label: string }[] = [
  { value: "bug", label: "🐛 Bug" },
  { value: "ui_bug", label: "🎨 UI Issue" },
  { value: "feature_request", label: "✨ Feature Idea" },
  { value: "help", label: "❓ Help" },
];

export function BugReportButton() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<BugType>("bug");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleClose() {
    setOpen(false);
    setTimeout(() => {
      setSubmitted(false);
      setError(null);
    }, 200);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Please add a short title for the issue.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const pageUrl = typeof window !== "undefined" ? window.location.href : null;
      const { error: insertErr } = await supabase.from("bug_reports").insert({
        reporter_id: user?.id ?? null,
        type,
        title: cleanTitle,
        description: description.trim() || null,
        page_url: pageUrl,
        status: "open",
      });
      if (insertErr) throw insertErr;
      setSubmitted(true);
      setTitle("");
      setDescription("");
      setType("bug");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Report a bug or send feedback"
        title="Report a Bug"
        className="fixed right-4 bottom-20 md:bottom-5 z-40 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 py-2 text-xs font-bold text-slate-700 shadow-lg backdrop-blur transition-all hover:border-red-300 hover:bg-red-50 hover:text-red-700 active:scale-95"
      >
        <Bug className="h-3.5 w-3.5 text-red-500" />
        <span className="hidden sm:inline">Report Bug</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={handleClose}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <Bug className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Report a Bug or Feedback</h2>
                  <p className="text-[11px] text-slate-500">Sent directly to the UniThrift team</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {submitted ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <h3 className="text-base font-bold text-slate-900">Thanks for reporting!</h3>
                <p className="text-xs text-slate-600">
                  We received your report and will look into it right away.
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="mt-2 inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Category
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {REPORT_TYPES.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setType(opt.value)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                          type === opt.value
                            ? "border-indigo-500 bg-indigo-50 text-indigo-900"
                            : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Summary *
                  </label>
                  <input
                    required
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Photo upload stuck on profile page"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    Details (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1200}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What happened and how can we reproduce it?"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                    {error}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-60"
                  >
                    {submitting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {submitting ? "Sending..." : "Submit Report"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
