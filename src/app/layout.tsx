import "./tokens.css";
import "./globals.css";
import type { ReactNode } from "react";

export const metadata = { title: "Brévan OS · Interventions" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><head><link rel="preload" href="/polices/inter.woff2" as="font" type="font/woff2" crossOrigin="" /></head><body>{children}</body></html>;
}
