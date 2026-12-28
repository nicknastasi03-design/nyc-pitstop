import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Outfit } from "next/font/google";
import "./globals.css";
import "./nycnow.css";
import NycNowBar from "@/components/NycNowBar";
import { SITE } from "@/lib/seo";

const body = Plus_Jakarta_Sans({ variable: "--font-body", subsets: ["latin"] });
const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["600"],
});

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
    images: [{ url: "https://nycnow.app/og.png", width: 1200, height: 630, alt: "NYC Now. What do you need right now? Free NYC tools by Drevic." }],
  },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description, images: ["https://nycnow.app/og.png"] },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${body.variable} ${outfit.variable} min-h-screen antialiased`}
      >
        <NycNowBar current="pitstop" />
        {children}
      </body>
    </html>
  );
}
