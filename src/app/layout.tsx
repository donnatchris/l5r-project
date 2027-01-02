import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { Footer } from "./footer";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const title = "La Légende des Cinq Anneaux - beyond";
const description =
  "Créez et jouez vos personnages pour La Légende des Cinq Anneaux, quatrième édition.";
const images = [{ url: "/partage.jpg", width: 1200, height: 630, alt: title }];

export const metadata: Metadata = {
  metadataBase: process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL) : undefined,
  title,
  description,
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: title,
    title,
    description,
    images,
  },
  twitter: { card: "summary_large_image", title, description, images },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {children}
        <Footer />
        <Toaster theme="dark" />
      </body>
    </html>
  );
}
