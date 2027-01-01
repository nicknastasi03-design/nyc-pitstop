import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import "./nycnow.css";
import NycNowBar from "@/components/NycNowBar";
import { SITE } from "@/lib/seo";

const body = Archivo({ variable: "--font-body", subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://nycnow.app"),
  title: SITE.title,
  description: SITE.description,
  // This app also answers on its own domains. nycnow.app is the address search engines should index.
  alternates: { canonical: SITE.url },
  openGraph: {
    type: "website",
    siteName: "NYC Now",
    url: SITE.url,
    title: SITE.title,
    description: SITE.description,
    locale: "en_US",
    images: [{ url: "https://nycnow.app/og.png?v=3", width: 1200, height: 630, alt: "NYC Now. What do you need right now? Free NYC tools by Drevic." }],
  },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description, images: ["https://nycnow.app/og.png?v=3"] },
};

export const viewport: Viewport = { themeColor: "#94d4ff" };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="/pitstop/motion.css?v=2" />
        {/* plain script, not next/script: the page-to-page move starts before first paint */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/pitstop/motion.js?v=6" />
        <script src="/pitstop/share.js?v=2" defer />
      </head>
      <body
        data-cat="neighborhood"
        className={`${body.variable} min-h-screen antialiased`}
      >
        <NycNowBar current="pitstop" />
        {children}
      </body>
    </html>
  );
}
