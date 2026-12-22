import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Archivo, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import AppSetup from "@/components/AppSetup";
import TabBar from "@/components/TabBar";
import Header from "@/components/Header";
import { paymentsEnabled } from "@/lib/features";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  weight: ["700", "800", "900"],
});

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Level Up — Adaptive Training & Indian Nutrition",
  description: "Rule-built gym, home and yoga training plans that adapt every week.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Level Up", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f1ea" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0e0c" },
  ],
};

const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem("levelup.theme.v1");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;}else{document.documentElement.dataset.theme=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${archivo.variable} ${instrumentSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Suspense>
          <AppSetup />
        </Suspense>
        <Suspense>
          <Header />
        </Suspense>
        <div className="flex flex-1 flex-col">{children}</div>
        <footer className="border-t border-line bg-surface/60 px-5 py-8 text-xs text-muted">
          <div className="mx-auto flex max-w-5xl flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="max-w-xl leading-relaxed">
              <span className="font-bold text-foreground">Level Up Training System</span> — General fitness guidance,
              not medical advice. If you feel sharp pain or unwell, stop immediately and speak with a doctor or coach.
            </div>
            <div className="flex flex-wrap items-center gap-5 font-semibold text-foreground">
              <Link href="/plan" className="hover:text-accent">
                Training Plan
              </Link>
              <Link href="/library" className="hover:text-accent">
                Movement Index
              </Link>
              {paymentsEnabled() && (
                <Link href="/pricing" className="text-accent hover:underline underline-offset-4">
                  Level Up Plus
                </Link>
              )}
            </div>
          </div>
        </footer>
        <Suspense>
          <TabBar />
        </Suspense>
      </body>
    </html>
  );
}
