import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chit Manager",
  description: "Track your chits, bids, and what you pay each term.",
  applicationName: "Chit Manager",
  appleWebApp: { capable: true, title: "Chit Manager", statusBarStyle: "default" },
};
export const viewport: Viewport = { themeColor: "#f5f6f0" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
