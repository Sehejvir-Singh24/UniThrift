import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { Navbar } from "@/components/Navbar";
import { PushOptInBanner } from "@/components/PushOptInBanner";
import { VerificationGuard } from "@/components/VerificationGuard";
import { BugReportButton } from "@/components/BugReportButton";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "UniThrift & UniMatch — Campus Builders, Hackathons & Marketplace",
  description:
    "Find hackathon teammates, startup co-founders, and project collaborators across Delhi colleges, plus buy and sell campus gear with verified students.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-10">
        <AuthProvider>
          <Navbar />
          <PushOptInBanner />
          <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
            <VerificationGuard>{children}</VerificationGuard>
          </main>
          <BugReportButton />
        </AuthProvider>
      </body>
    </html>
  );
}
