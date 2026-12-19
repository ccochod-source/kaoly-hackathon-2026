import { readFile } from "node:fs/promises";
import type { NextRequest } from "next/server";

export async function GET(r: NextRequest) {
  const origin = r.headers.get("origin");
  if (
    process.env.TERRAIN_DEMO !== "1" ||
    !["localhost", "127.0.0.1"].includes(r.nextUrl.hostname) ||
    (origin && URL.parse(origin)?.host !== r.headers.get("host"))
  )
    return new Response(null, { status: 403 });
  const tab = r.nextUrl.searchParams.get("tab") || "";
  if (
    !["Cash", "Clients", "Stocks", "Contrats", "Facturation", "Devis"].includes(
      tab,
    )
  )
    return new Response(null, { status: 400 });
  try {
    return new Response(
      await readFile(
        tab === "Cash"
          ? ".terrain-cash.json"
          : ".terrain-desk-" + tab + ".json",
        "utf8",
      ),
      {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
