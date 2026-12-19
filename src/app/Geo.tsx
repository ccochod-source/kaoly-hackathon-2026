"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafMap, LayerGroup } from "leaflet";
import "leaflet/dist/leaflet.css";
import centres from "./centres.json";
import type { Props, Job } from "./shared";
// Centres communaux et arrondissements, API Découpage administratif, Etalab.
function locate(j: Job) {
  const cp = j.address.match(/\b\d{5}\b/)?.[0] || "";
  const values = (centres as Record<string, (string | number)[][]>)[cp];
  const clean = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[^a-z]/g, "");
  const c =
    values?.find((a) => String(a[0]).endsWith("Arrondissement")) ??
    (values?.length === 1
      ? values[0]
      : values?.find((a) => clean(j.address).endsWith(clean(String(a[0])))));
  return c
    ? { cp, pos: [Number(c[1]), Number(c[2])] as [number, number] }
    : null;
}
export default function Geo(p: Props) {
  const node = useRef<HTMLDivElement>(null);
  const [ctx, set] = useState<{
    L: typeof import("leaflet");
    map: LeafMap;
    group: LayerGroup;
  }>();
  const [failed, F] = useState(false);
  const latest = useRef(p);
  latest.current = p;
  useEffect(() => {
    let disposed = false,
      map: LeafMap | undefined,
      observer: ResizeObserver;
    import("leaflet").then((L) => {
      if (disposed || !node.current) return;
      map = L.map(node.current, {
        zoomControl: false,
        scrollWheelZoom: false,
        attributionControl: false,
      }).setView([48.856, 2.35], 12);
      L.control.zoom({ position: "topright" }).addTo(map);
      L.control.attribution({ prefix: false }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://osm.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      })
        .on("tileerror", () => F(true))
        .on("tileload", () => F(false))
        .addTo(map);
      observer = new ResizeObserver(() => map?.invalidateSize());
      observer.observe(node.current);
      set({ L, map, group: L.layerGroup().addTo(map) });
    });
    return () => {
      disposed = true;
      observer?.disconnect();
      map?.remove();
    };
  }, [p.dark]);
  const focus = locate(p.job);
  useEffect(() => {
    if (ctx && ctx.map.getContainer() === node.current)
      ctx.map.setView(
        focus?.pos ?? (p.city === "Paris" ? [48.856, 2.35] : [45.76, 4.84]),
        p.city === "Paris" ? 12 : 13,
        { animate: false },
      );
  }, [ctx, p.city, p.job.id]);
  useEffect(() => {
    if (!ctx || ctx.map.getContainer() !== node.current) return;
    const { L, group } = ctx;
    group.clearLayers();
    const zones = new Map<string, Job[]>();
    for (const j of p.rows.filter(
      (x) => x.city === p.city && x.day === p.job.day,
    )) {
      const point = locate(j);
      if (!point) continue;
      if (!zones.has(point.cp)) zones.set(point.cp, []);
      zones.get(point.cp)!.push(j);
    }
    if (p.job.tech && (p.dark || p.role === "Technicien")) {
      const points = p.rows
        .filter((x) => x.tech === p.job.tech && x.day === p.job.day)
        .sort((a, b) => a.slot.localeCompare(b.slot))
        .flatMap((x) => (locate(x)?.pos ? [locate(x)!.pos] : []));
      if (points.length > 1)
        L.polyline(points, {
          color: "#0879ff",
          weight: 4,
          dashArray: "8 6",
          interactive: false,
        }).addTo(group);
    }
    zones.forEach((jobs, cp) => {
      const active = cp === focus?.cp;
      const marker = L.marker(locate(jobs[0])!.pos, {
        title: cp + " · " + jobs.length + " mission(s)",
        zIndexOffset: active ? 500 : 0,
        icon: L.divIcon({
          className: "br-marker",
          iconSize: [30, 30],
          html:
            '<span style="display:grid;place-items:center;box-shadow:0 2px 6px #0005;border:2px solid white;border-radius:50%;width:30px;height:30px;font:bold 14px Arial;background:' +
            (active ? "#06f;color:white" : "white;color:#25282e") +
            '">' +
            jobs.length +
            "</span>",
        }),
      });
      marker
        .on("click", () => {
          const q = latest.current;
          q.select(
            jobs[(jobs.findIndex((x) => x.id === q.job.id) + 1) % jobs.length],
          );
        })
        .addTo(group);
    });
  }, [ctx, p.rows, p.city, p.job.id]);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        isolation: "isolate",
        background: p.dark ? "#232932" : "#e7ebef",
      }}
    >
      <div
        className={p.dark ? "br-night" : "br-day"}
        ref={node}
        style={{ height: "100%", background: "transparent" }}
      />
      <span
        style={{
          position: "absolute",
          bottom: 16,
          left: 8,
          zIndex: 450,
          background: "#fffe",
          color: "#343940",
          fontSize: 11,
          padding: "4px 8px",
          borderRadius: 6,
          pointerEvents: "none",
        }}
      >
        {failed ? "Fond indisponible · " : ""}
        {focus
          ? p.dark || p.role === "Technicien"
            ? "Tournée indicative par secteur"
            : "Missions par secteur"
          : "Adresse non localisée"}{" "}
        · {p.job.day.slice(-2)} déc.
      </span>
    </div>
  );
}
