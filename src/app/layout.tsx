import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Devanagari, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { APP_CONFIG } from "../../config/app.config";
import { AppProviders } from "@/components/providers/AppProviders";
import { getPreferredLanguage } from "@/lib/auth/session";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const devanagari = Noto_Sans_Devanagari({
  variable: "--font-devanagari",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const mono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: `${APP_CONFIG.appName} — Upload Notes, Master Any Syllabus`,
  description: APP_CONFIG.tagline,
  applicationName: APP_CONFIG.appName,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_CONFIG.appName,
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialLanguage = await getPreferredLanguage();

  return (
    <html
      lang={initialLanguage === "hi" ? "hi" : "en"}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${jakarta.variable} ${devanagari.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <AppProviders initialLanguage={initialLanguage}>{children}</AppProviders>
      </body>
    </html>
  );
}
