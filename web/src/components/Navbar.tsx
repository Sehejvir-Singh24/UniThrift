"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Handshake,
  ShoppingBag,
  MessageSquare,
  User,
  ShieldCheck,
  LogOut,
  PlusCircle,
  Sparkles,
  Users,
  Compass,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { NotificationBell } from "./NotificationBell";
import { getInitials } from "@/lib/supabase";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOut } = useAuth();

  const isGateway = pathname === "/";
  const isUniMatch = pathname.startsWith("/unimatch");

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  // ── 1. GATEWAY HEADER (/) ──────────────────────────────────────────────────
  if (isGateway) {
    return (
      <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <img
              src="/assets/unithrift-logo.webp"
              alt="UniThrift"
              className="h-7 sm:h-8 w-auto object-contain"
            />
            <span className="font-bold text-slate-900 text-base sm:text-lg tracking-tight whitespace-nowrap">
              UniThrift
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {user ? (
              <>
                {profile?.role === "admin" && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 sm:px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Admin
                  </Link>
                )}
                <NotificationBell tone="slate" />
                <Link
                  href="/profile"
                  className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 p-1 sm:pl-1 sm:pr-3 hover:border-slate-300 shrink-0"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-700 text-[11px] font-bold text-white">
                    {getInitials(profile?.full_name || user.email)}
                  </span>
                  <span className="hidden sm:inline text-xs font-semibold text-slate-700 max-w-[110px] truncate">
                    {profile?.full_name || user.email?.split("@")[0]}
                  </span>
                </Link>
                <button
                  onClick={handleSignOut}
                  title="Sign out"
                  aria-label="Sign out"
                  className="inline-flex items-center justify-center rounded-full bg-slate-100 p-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 whitespace-nowrap shrink-0"
                >
                  <LogOut className="h-4 w-4 sm:hidden" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </>
            ) : (
              <Link
                href="/auth"
                className="rounded-full bg-[#006e2f] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 shadow-xs"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>
    );
  }

  // ── 2. UNIMATCH PLATFORM SHELL (/unimatch/*) ──────────────────────────────
  if (isUniMatch) {
    return (
      <>
        <header className="sticky top-0 z-40 border-b border-indigo-100 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            {/* Left: Platform Switcher to UniThrift */}
            <div className="flex items-center gap-2.5">
              <Link
                href="/marketplace"
                title="Switch to UniThrift Marketplace"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-colors"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">UniThrift</span>
              </Link>

              <Link href="/unimatch" className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xs">
                  <Handshake className="h-4 w-4" />
                </div>
                <div className="leading-tight">
                  <span className="font-bold text-slate-900 tracking-tight text-base block">
                    UniMatch
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-600 hidden sm:block">
                    Campus Friends &amp; Teammates
                  </span>
                </div>
              </Link>
            </div>

            {/* Center: UniMatch Platform Nav */}
            <nav className="hidden md:flex items-center gap-1">
              <Link
                href="/unimatch"
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  isActive("/unimatch", true)
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                }`}
              >
                <Compass className="h-4 w-4" />
                Discover
              </Link>
              <Link
                href="/unimatch/squads"
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  isActive("/unimatch/squads") || isActive("/unimatch/new")
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                }`}
              >
                <Users className="h-4 w-4" />
                Open Squads
              </Link>
              <Link
                href="/unimatch/connections"
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  isActive("/unimatch/connections")
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                Connections
              </Link>
            </nav>

            {/* Right: Profile / Sign In */}
            <div className="flex items-center gap-2">
              {user ? (
                <>
                  <NotificationBell tone="indigo" />
                  <Link
                    href="/profile"
                    className="flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50/70 p-1 sm:pl-1 sm:pr-3 hover:border-indigo-300 shrink-0"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                      {getInitials(profile?.full_name || user.email)}
                    </span>
                    <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[100px] truncate">
                      {profile?.full_name || user.email?.split("@")[0]}
                    </span>
                  </Link>
                  <button
                    onClick={handleSignOut}
                    title="Sign out"
                    className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <Link
                  href={`/auth?next=${encodeURIComponent(pathname)}`}
                  className="rounded-full bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  Sign In
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* UniMatch Mobile Bottom Bar */}
        <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-indigo-100 bg-white/95 backdrop-blur-md md:hidden">
          <div className="grid grid-cols-4 h-16">
            {[
              { href: "/unimatch", label: "Discover", icon: Compass, exact: true },
              { href: "/unimatch/squads", label: "Squads", icon: Users, exact: false },
              { href: "/unimatch/connections", label: "Connects", icon: MessageSquare, exact: false },
              { href: "/profile", label: "Profile", icon: User, exact: false },
            ].map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                    active ? "text-indigo-600" : "text-slate-500"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </>
    );
  }

  // ── 3. UNITHRIFT MARKETPLACE SHELL (/marketplace, /inbox, /profile, /admin) ─
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/marketplace" className="flex items-center gap-2">
              <img
                src="/assets/unithrift-logo.webp"
                alt="UniThrift"
                className="h-8 w-auto object-contain"
              />
              <span className="font-bold text-slate-900 tracking-tight text-base">
                UniThrift
              </span>
            </Link>

            {/* Switcher to UniMatch */}
            <Link
              href="/unimatch"
              title="Switch to UniMatch Campus Connections"
              className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>UniMatch</span>
            </Link>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/marketplace"
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                isActive("/marketplace", true)
                  ? "bg-[#006e2f] text-white"
                  : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              Marketplace
            </Link>
            <Link
              href="/marketplace/sell"
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                isActive("/marketplace/sell")
                  ? "bg-[#006e2f] text-white"
                  : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              Sell Item
            </Link>
            <Link
              href="/inbox"
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                isActive("/inbox")
                  ? "bg-[#006e2f] text-white"
                  : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
              }`}
            >
              <MessageSquare className="h-4 w-4" />
              Inbox
            </Link>
            {profile?.role === "admin" && (
              <Link
                href="/admin"
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  isActive("/admin")
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-600 hover:bg-amber-50 hover:text-amber-800"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <NotificationBell tone="emerald" />
                <Link
                  href="/profile"
                  className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/70 p-1 sm:pl-1 sm:pr-3 hover:border-emerald-300 shrink-0"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#006e2f] text-[11px] font-bold text-white">
                    {getInitials(profile?.full_name || user.email)}
                  </span>
                  <span className="hidden sm:inline text-xs font-semibold text-slate-800 max-w-[100px] truncate">
                    {profile?.full_name || user.email?.split("@")[0]}
                  </span>
                </Link>
                <button
                  onClick={handleSignOut}
                  title="Sign out"
                  className="rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <Link
                href={`/auth?next=${encodeURIComponent(pathname)}`}
                className="rounded-full bg-[#006e2f] px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* UniThrift Mobile Bottom Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-emerald-100 bg-white/95 backdrop-blur-md md:hidden">
        <div className="grid grid-cols-4 h-16">
          {[
            { href: "/marketplace", label: "Market", icon: ShoppingBag, exact: true },
            { href: "/marketplace/sell", label: "Sell", icon: PlusCircle, exact: false },
            { href: "/inbox", label: "Inbox", icon: MessageSquare, exact: false },
            { href: "/profile", label: "Profile", icon: User, exact: false },
          ].map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  active ? "text-[#006e2f]" : "text-slate-500"
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
