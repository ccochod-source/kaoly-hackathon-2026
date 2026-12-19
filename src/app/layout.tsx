import "./globals.css";
import type { ReactNode } from "react";

export const metadata = { title: "Brévan OS · Interventions" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="fr"><body>{children}</body></html>;
}
