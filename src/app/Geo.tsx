"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as GLMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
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
import s from "./Geo.module.css";
import {
  ArrowDownUp,
  Plus,
  Minus,
  Crosshair,
  X,
  MapPin,
  Route,
  ChevronDown,
  ChevronLeft,
} from "lucide-react";
type Point = [number, number];
type Stop = { label: string; pos: Point };
type Path = {
  duration: number;
  distance: number;
  geometry: { type: "LineString"; coordinates: Point[] };
  legs: { summary: string }[];
};
function sector(j: Job): Stop | null {
  const z = locate(j);
  return z ? { label: j.name + " · " + z.cp, pos: [z.pos[1], z.pos[0]] } : null;
}
export default function Geo(p: Props) {
  const node = useRef<HTMLDivElement>(null);
  const [ctx, C] = useState<{
    map: GLMap;
    lib: typeof import("maplibre-gl");
  }>();
  const [tilt, T] = useState(false),
    [fail, F] = useState(false);
  const paris = p.city === "Paris";
  const hub: Stop = paris
    ? { label: "Gennevilliers · centre", pos: [2.288, 48.9319] }
    : { label: "Vénissieux · centre", pos: [4.8805, 45.7012] };
  const centre: Point = paris ? [2.35, 48.857] : [4.84, 45.76];
  const [stops, S] = useState<(Stop | null)[]>([hub, sector(p.job)]);
  const [editing, E] = useState<number | null>(null),
    [q, Q] = useState(""),
    [paths, R] = useState<Path[]>([]),
    [index, I] = useState(0),
    [busy, B] = useState(false),
    [error, A] = useState(""),
    [fold, H] = useState(false);
  const req = useRef<AbortController | null>(null);
  const edit = useRef(editing);
  edit.current = editing;
  const phone = p.role === "Technicien";
  const jobs = p.rows.filter(
    (j) => j.city === p.city && (!phone || j.tech === p.job.tech) && locate(j),
  );
  function change(list: (Stop | null)[]) {
    req.current?.abort();
    B(false);
    S(list);
    R([]);
    I(0);
    A("");
    E(null);
    Q("");
    H(false);
  }
  function choose(stop: Stop, i = editing ?? stops.length - 1) {
    change(stops.map((x, k) => (k === i ? stop : x)));
  }
  const click = useRef(choose);
  click.current = choose;
  useEffect(() => {
    let disposed = false,
      map: GLMap | undefined,
      obs: ResizeObserver;
    import("maplibre-gl")
      .then((lib) => {
        if (!node.current || disposed) return;
        lib.setWorkerUrl("/brevan-worker.mjs");
        map = new lib.Map({
          container: node.current,
          style: "https://tiles.openfreemap.org/styles/positron",
          center: sector(p.job)?.pos ?? centre,
          zoom: paris ? 11.8 : 12.4,
          attributionControl: false,
          renderWorldCopies: false,
        });
        const m = map;
        m.addControl(new lib.AttributionControl({ compact: true }));
        obs = new ResizeObserver(() => m.resize());
        obs.observe(node.current);
        m.on("error", () => {
          if (!m.isStyleLoaded() && !m.getStyle()?.layers?.length) F(true);
        });
        m.on("load", () => {
          if (disposed) return;
          for (const [id, color] of [
            ["water", "#9bcffd"],
            ["park", "#c9e6d1"],
            ["building", "#dadce0"],
          ])
            if (m.getLayer(id)?.type === "fill")
              m.setPaintProperty(id, "fill-color", color);
          m.addLayer(
            {
              id: "volumes",
              type: "fill-extrusion",
              source: "openmaptiles",
              "source-layer": "building",
              minzoom: 14,
              layout: { visibility: "none" },
              paint: {
                "fill-extrusion-color": "#e0e3e7",
                "fill-extrusion-height": [
                  "coalesce",
                  ["get", "render_height"],
                  6,
                ],
                "fill-extrusion-opacity": 0.82,
              },
            },
            "waterway_line_label",
          );
          C({ map: m, lib });
        });
        m.on("click", (e) => {
          const hit = m
            .queryRenderedFeatures(e.point)
            .find((f) => f.layer.id.startsWith("way-"));
          if (hit && edit.current === null) {
            I(Number(hit.layer.id.slice(4)));
            H(false);
            return;
          }
          const { lng, lat } = e.lngLat;
          click.current({
            pos: [lng, lat],
            label: "Point choisi · " + lat.toFixed(4) + ", " + lng.toFixed(4),
          });
        });
      })
      .catch(() => F(true));
    return () => {
      disposed = true;
      obs?.disconnect();
      map?.remove();
      req.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!ctx) return;
    const { map, lib } = ctx;
    const markers: InstanceType<typeof lib.Marker>[] = [];
    const used = new Set(stops.map((x) => x?.pos.join()));
    function pin(
      pos: Point,
      label: string,
      text: string,
      active: boolean,
      fn: () => void,
    ) {
      const el = document.createElement("button");
      el.className = active ? s.active : s.pin;
      el.title = label;
      el.setAttribute("aria-label", label);
      el.textContent = text;
      el.onclick = (e) => {
        e.stopPropagation();
        fn();
      };
      markers.push(new lib.Marker({ element: el }).setLngLat(pos).addTo(map));
    }
    stops.forEach((v, i) => {
      if (v)
        pin(v.pos, v.label, String.fromCharCode(65 + i), true, () => {
          E(i);
          H(false);
        });
    });
    if (!paths.length)
      for (const j of jobs.filter(
        (x) => x.day === p.job.day && x.stage !== "Terminée",
      )) {
        const z = sector(j)!;
        if (used.has(z.pos.join())) continue;
        used.add(z.pos.join());
        pin(z.pos, z.label, "", false, () => {
          click.current(z);
          p.select(j);
        });
      }
    return () => markers.forEach((m) => m.remove());
  }, [ctx, stops, paths, p.job.day, p.rows]);
  useEffect(() => {
    if (!ctx) return;
    const { map } = ctx;
    paths.forEach((path, i) => {
      const id = "way-" + i;
      map.addSource(id, {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: path.geometry },
      });
      map.addLayer({
        id,
        type: "line",
        source: id,
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-width": i === index ? 6 : 5,
          "line-color": i === index ? "#006aff" : "#8e9db5",
        },
      });
    });
    if (paths[index]) map.moveLayer("way-" + index);
    return () =>
      paths.forEach((_, i) => {
        const id = "way-" + i;
        if (map.getLayer(id)) map.removeLayer(id);
        if (map.getSource(id)) map.removeSource(id);
      });
  }, [ctx, paths, index]);
  function fit(points: Point[]) {
    if (!ctx || !points.length) return;
    const { map, lib } = ctx,
      bounds = new lib.LngLatBounds();
    points.forEach((x) => bounds.extend(x));
    const wide = map.getContainer().clientWidth > 780;
    map.fitBounds(bounds, {
      padding: wide
        ? { left: 405, right: 80, top: 80, bottom: 80 }
        : { left: 45, right: 45, top: 60, bottom: 180 },
      duration: 600,
      maxZoom: 15,
    });
  }
  async function calculate() {
    const controller = new AbortController();
    req.current = controller;
    B(true);
    A("");
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const coords = stops
        .map((v) => v!.pos.map((n) => n.toFixed(5)).join(","))
        .join(";");
      const result = await fetch(
        "https://router.project-osrm.org/route/v1/driving/" +
          coords +
          "?alternatives=true&overview=full&geometries=geojson&steps=true",
        { signal: controller.signal },
      );
      const data = await result.json();
      if (!data.routes?.length) throw Error();
      R(data.routes);
      I(0);
      fit(data.routes.flatMap((r: Path) => r.geometry.coordinates));
    } catch {
      if (req.current === controller)
        A("Trajet indisponible. Vérifiez les points ou réessayez.");
    } finally {
      clearTimeout(timer);
      if (req.current === controller) B(false);
    }
  }
  const points = stops.flatMap((x) => (x ? [x.pos] : []));
  return (
    <div className={s.root}>
      <div ref={node} className={s.canvas} />
      <div className={s.tools}>
        {phone && (
          <button aria-label="Retour" onClick={() => p.go("Accueil")}>
            <ChevronLeft />
          </button>
        )}
        <button aria-label="Zoom avant" onClick={() => ctx?.map.zoomIn()}>
          <Plus />
        </button>
        <button aria-label="Zoom arrière" onClick={() => ctx?.map.zoomOut()}>
          <Minus />
        </button>
        <button
          aria-label="Cadrer les étapes"
          onClick={() => fit(paths[index]?.geometry.coordinates ?? points)}
        >
          <Crosshair />
        </button>
        <button
          aria-pressed={tilt}
          onClick={() => {
            if (!ctx) return;
            ctx.map.setLayoutProperty(
              "volumes",
              "visibility",
              tilt ? "none" : "visible",
            );
            ctx.map.easeTo({
              pitch: tilt ? 0 : 55,
              zoom: tilt ? 12 : Math.max(ctx.map.getZoom(), 15.3),
            });
            T(!tilt);
          }}
        >
          {tilt ? "2D" : "3D"}
        </button>
      </div>
      <section className={s.sheet}>
        <div className={s.row}>
          <Route size={21} />
          <strong>Itinéraire</strong>
          {!phone && (
            <select
              aria-label="Agence"
              value={p.city}
              onChange={(e) => p.setCity(e.target.value)}
            >
              <option>Paris</option>
              <option>Lyon</option>
            </select>
          )}
          <button
            aria-label={fold ? "Afficher" : "Réduire"}
            onClick={() => H(!fold)}
          >
            <ChevronDown style={{ transform: fold ? "rotate(180deg)" : "" }} />
          </button>
        </div>
        {!fold && (
          <>
            <div className={s.fields}>
              {stops.map((v, i) => (
                <div key={i} className={s.row}>
                  <b>{String.fromCharCode(65 + i)}</b>
                  <button
                    aria-pressed={editing === i}
                    onClick={() => {
                      E(editing === i ? null : i);
                      Q("");
                    }}
                  >
                    {v?.label || "Choisir sur la carte"}
                  </button>
                  {i === 1 && stops.length === 3 && (
                    <button
                      aria-label="Retirer l’étape"
                      onClick={() => change([stops[0], stops[2]])}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {editing !== null ? (
              <div className={s.search}>
                <input
                  autoFocus
                  value={q}
                  placeholder="Client, adresse ou clic sur la carte"
                  onChange={(e) => Q(e.target.value)}
                />
                {[hub, ...jobs.map((j) => sector(j)!)]
                  .filter((x) =>
                    (
                      x.label +
                      " " +
                      (jobs.find((j) => sector(j)?.label === x.label)
                        ?.address || "")
                    )
                      .toLowerCase()
                      .includes(q.toLowerCase()),
                  )
                  .slice(0, 6)
                  .map((x, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        choose(x);
                        ctx?.map.easeTo({ center: x.pos });
                      }}
                    >
                      <MapPin size={15} />
                      {x.label}
                    </button>
                  ))}
              </div>
            ) : (
              <>
                <div className={s.row}>
                  {stops.length === 2 && (
                    <button
                      onClick={() => {
                        change([stops[0], null, stops[1]]);
                        E(1);
                      }}
                    >
                      ＋ Étape
                    </button>
                  )}
                  <button onClick={() => change([...stops].reverse())}>
                    <ArrowDownUp size={15} /> Inverser
                  </button>
                  <button onClick={() => change([hub, sector(p.job)])}>
                    Rétablir
                  </button>
                </div>
                {paths.length ? (
                  paths.map((path, i) => (
                    <button
                      className={s.option}
                      key={i}
                      aria-pressed={i === index}
                      onClick={() => {
                        I(i);
                        fit(path.geometry.coordinates);
                      }}
                    >
                      <strong>{Math.ceil(path.duration / 60)} min</strong> ·{" "}
                      {(path.distance / 1000).toFixed(1)} km
                      <small>
                        {path.legs.map((l) => l.summary).join(" · ") ||
                          "Trajet routier"}
                      </small>
                    </button>
                  ))
                ) : (
                  <button
                    className={s.go}
                    disabled={busy || points.length !== stops.length}
                    onClick={calculate}
                  >
                    {busy ? "Calcul…" : "Calculer le trajet"}
                  </button>
                )}
                {paths.length > 0 && (
                  <a
                    target="_blank"
                    rel="noreferrer"
                    href={
                      "https://www.google.com/maps/dir/" +
                      points.map(([lng, lat]) => lat + "," + lng).join("/")
                    }
                  >
                    Ouvrir les étapes dans Maps ↗
                  </a>
                )}
              </>
            )}
            <small>
              {fail
                ? "Fond de carte indisponible"
                : error ||
                  "Repères par secteur · Cliquez pour préciser un point. Calcul OSRM hors trafic."}
            </small>
          </>
        )}
      </section>
    </div>
  );
}
