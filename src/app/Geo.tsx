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
  RotateCcw,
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
// Palette du fond de carte (WebGL : pas de variables CSS) — quasi monochrome, façon Uber.
const MAP = {
  fond: "#F2F2F3",
  bati: "#E7E7EA",
  batiBord: "#DEDEE2",
  parc: "#E3E9E1",
  eau: "#D3DCE4",
  route: "#FFFFFF",
  bord: "#DCDCE0",
  sentier: "#F8F8F9",
  limite: "#C9C9CF",
  libelle: "#71717A",
  encre: "#18181B",
  alternative: "#A1A1AA",
};
// Repeint les couches du style positron : rien de saturé, pas de POI ni d'écussons.
function calm(m: GLMap) {
  for (const l of m.getStyle().layers) {
    const id = l.id;
    if (/^poi|shield|^airport/.test(id)) {
      m.setLayoutProperty(id, "visibility", "none");
      continue;
    }
    if (l.type === "background")
      m.setPaintProperty(id, "background-color", MAP.fond);
    else if (l.type === "fill") {
      m.setPaintProperty(
        id,
        "fill-color",
        /water/.test(id)
          ? MAP.eau
          : /building/.test(id)
            ? MAP.bati
            : /ice|glacier/.test(id)
              ? MAP.fond
              : /park|wood|grass|landcover/.test(id)
                ? MAP.parc
                : /residential/.test(id)
                  ? "#EFEFF1"
                  : /aeroway/.test(id)
                    ? "#ECECEF"
                    : MAP.fond,
      );
      if (/building/.test(id))
        m.setPaintProperty(id, "fill-outline-color", MAP.batiBord);
    } else if (l.type === "line")
      m.setPaintProperty(
        id,
        "line-color",
        /water/.test(id)
          ? MAP.eau
          : /casing|subtle|taxiway|rail(?!.*dash)/.test(id)
            ? MAP.bord
            : /boundary/.test(id)
              ? MAP.limite
              : /pier/.test(id)
                ? MAP.fond
                : /dash|tunnel|path/.test(id)
                  ? MAP.sentier
                  : MAP.route,
      );
    else if (l.type === "symbol") {
      // Libellés en français plutôt qu'en anglais (name_en par défaut).
      if (JSON.stringify(l.layout?.["text-field"] ?? "").includes("name_en"))
        m.setLayoutProperty(id, "text-field", [
          "coalesce",
          ["get", "name:fr"],
          ["get", "name:latin"],
          ["get", "name"],
        ]);
      m.setPaintProperty(id, "text-color", MAP.libelle);
      m.setPaintProperty(id, "text-halo-color", "#FFFFFF");
      m.setPaintProperty(id, "text-halo-width", 1.2);
    }
  }
}
// Moins d'animations demandées : la caméra saute au lieu de glisser.
const still = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = () => (still() ? { duration: 0 } : {});
const minutes = (sec: number) => Math.ceil(sec / 60) + " min";
const km = (m: number) => (m / 1000).toFixed(1).replace(".", ",") + " km";
export default function Geo(p: Props) {
  const node = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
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
  // Départ = rond, arrivée = carré, étape intermédiaire = petit rond.
  const kind = (i: number) =>
    i === 0 ? s.depart : i === stops.length - 1 ? s.arrivee : s.etape;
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
          calm(m);
          // Sur mobile, l'attribution reste repliée derrière son bouton (i).
          const attrib = m
            .getContainer()
            .querySelector(".maplibregl-ctrl-attrib");
          if (attrib && m.getContainer().clientWidth <= 780) {
            attrib.classList.remove("maplibregl-compact-show");
            attrib.removeAttribute("open");
          }
          m.addLayer(
            {
              id: "volumes",
              type: "fill-extrusion",
              source: "openmaptiles",
              "source-layer": "building",
              minzoom: 14,
              layout: { visibility: "none" },
              paint: {
                "fill-extrusion-color": MAP.bati,
                "fill-extrusion-height": [
                  "coalesce",
                  ["get", "render_height"],
                  6,
                ],
                "fill-extrusion-opacity": 0.85,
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
            I(parseInt(hit.layer.id.slice(4)));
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
    function pin(pos: Point, label: string, cls: string, fn: () => void) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = s.repere + " " + cls;
      el.title = label;
      el.setAttribute("aria-label", label);
      el.onclick = (e) => {
        e.stopPropagation();
        fn();
      };
      markers.push(new lib.Marker({ element: el }).setLngLat(pos).addTo(map));
    }
    stops.forEach((v, i) => {
      if (v)
        pin(v.pos, String.fromCharCode(65 + i) + " · " + v.label, kind(i), () => {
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
        pin(z.pos, z.label, s.job, () => {
          click.current(z);
          p.select(j);
        });
      }
    return () => markers.forEach((m) => m.remove());
  }, [ctx, stops, paths, p.job.day, p.rows]);
  useEffect(() => {
    if (!ctx) return;
    const { map } = ctx;
    const canvas = map.getCanvas();
    const hand = () => {
      canvas.style.cursor = "pointer";
    };
    const rest = () => {
      canvas.style.cursor = "";
    };
    const line = { "line-join": "round", "line-cap": "round" } as const;
    paths.forEach((path, i) => {
      const id = "way-" + i,
        top = i === index;
      map.addSource(id, {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: path.geometry },
      });
      // Liseré blanc sous le tracé pour le détacher du fond.
      map.addLayer({
        id: id + "-casing",
        type: "line",
        source: id,
        layout: line,
        paint: { "line-width": top ? 9 : 7, "line-color": "#FFFFFF" },
      });
      map.addLayer({
        id,
        type: "line",
        source: id,
        layout: line,
        paint: {
          "line-width": top ? 5.5 : 4,
          "line-color": top ? MAP.encre : MAP.alternative,
        },
      });
      if (!top) {
        map.on("mouseenter", id, hand);
        map.on("mouseleave", id, rest);
      }
    });
    if (paths[index]) {
      map.moveLayer("way-" + index + "-casing");
      map.moveLayer("way-" + index);
    }
    return () => {
      paths.forEach((_, i) => {
        const id = "way-" + i;
        map.off("mouseenter", id, hand);
        map.off("mouseleave", id, rest);
        for (const layer of [id, id + "-casing"])
          if (map.getLayer(layer)) map.removeLayer(layer);
        if (map.getSource(id)) map.removeSource(id);
      });
      rest();
    };
  }, [ctx, paths, index]);
  // Bulle d'ETA près de l'arrivée, du côté opposé à l'arrivée du tracé.
  useEffect(() => {
    const path = paths[index],
      start = stops[0],
      end = stops[stops.length - 1];
    if (!ctx || !path || !end) return;
    const { map, lib } = ctx;
    const east = !start || end.pos[0] >= start.pos[0];
    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.onclick = (e) => e.stopPropagation();
    const bubble = document.createElement("span");
    bubble.className = s.eta;
    const time = document.createElement("strong");
    time.textContent = minutes(path.duration);
    const dist = document.createElement("span");
    dist.textContent = km(path.distance);
    bubble.append(time, dist);
    el.append(bubble);
    const marker = new lib.Marker({
      element: el,
      anchor: east ? "left" : "right",
      offset: [east ? 18 : -18, 0],
    })
      .setLngLat(end.pos)
      .addTo(map);
    return () => {
      marker.remove();
    };
  }, [ctx, paths, index, stops]);
  function fit(points: Point[]) {
    if (!ctx || !points.length) return;
    const { map, lib } = ctx,
      bounds = new lib.LngLatBounds();
    points.forEach((x) => bounds.extend(x));
    const box = map.getContainer(),
      panel = sheet.current;
    const wide = box.clientWidth > 780,
      h = box.clientHeight;
    map.fitBounds(bounds, {
      padding: wide
        ? {
            left: (panel ? panel.offsetLeft + panel.offsetWidth : 376) + 48,
            right: 80,
            top: 72,
            bottom: 72,
          }
        : {
            left: 40,
            right: 68,
            top: 68,
            // La feuille du bas grandit jusqu'à 50 % quand les trajets s'affichent.
            bottom: Math.min(
              Math.max(panel?.offsetHeight ?? 0, h * 0.5) + 16,
              h - 200,
            ),
          },
      duration: still() ? 0 : 600,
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
    <div className={phone ? s.root + " " + s.phone : s.root}>
      <div ref={node} className={s.canvas} />
      {phone && (
        <button
          className={s.back}
          aria-label="Retour"
          onClick={() => p.go("Accueil")}
        >
          <ChevronLeft />
        </button>
      )}
      <div className={s.tools}>
        <div className={s.group}>
          <button
            aria-label="Zoom avant"
            onClick={() => ctx?.map.zoomIn(ease())}
          >
            <Plus />
          </button>
          <button
            aria-label="Zoom arrière"
            onClick={() => ctx?.map.zoomOut(ease())}
          >
            <Minus />
          </button>
        </div>
        <button
          aria-label="Cadrer les étapes"
          onClick={() => fit(paths[index]?.geometry.coordinates ?? points)}
        >
          <Crosshair />
        </button>
        <button
          className={s.relief}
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
              ...ease(),
            });
            T(!tilt);
          }}
        >
          {tilt ? "2D" : "3D"}
        </button>
      </div>
      <section ref={sheet} className={s.sheet}>
        <div className={s.head}>
          <Route />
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
            className={s.icone}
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
                <div key={i} className={s.stop}>
                  <b className={kind(i)}>
                    <span className={s.sr}>{String.fromCharCode(65 + i)}</span>
                  </b>
                  <button
                    className={v ? s.champ : s.champ + " " + s.vide}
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
                      className={s.icone}
                      aria-label="Retirer l’étape"
                      onClick={() => change([stops[0], stops[2]])}
                    >
                      <X />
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
                        ctx?.map.easeTo({ center: x.pos, ...ease() });
                      }}
                    >
                      <MapPin />
                      <span>{x.label}</span>
                    </button>
                  ))}
              </div>
            ) : (
              <>
                <div className={s.actions}>
                  {stops.length === 2 && (
                    <button
                      onClick={() => {
                        change([stops[0], null, stops[1]]);
                        E(1);
                      }}
                    >
                      <Plus /> Étape
                    </button>
                  )}
                  <button onClick={() => change([...stops].reverse())}>
                    <ArrowDownUp /> Inverser
                  </button>
                  <button onClick={() => change([hub, sector(p.job)])}>
                    <RotateCcw /> Rétablir
                  </button>
                </div>
                {paths.length ? (
                  <div className={s.options}>
                    {paths.map((path, i) => (
                      <button
                        className={s.option}
                        key={i}
                        aria-pressed={i === index}
                        onClick={() => {
                          I(i);
                          fit(path.geometry.coordinates);
                        }}
                      >
                        <strong>{minutes(path.duration)}</strong>
                        <span>{km(path.distance)}</span>
                        <small>
                          {path.legs.map((l) => l.summary).join(" · ") ||
                            "Trajet routier"}
                        </small>
                      </button>
                    ))}
                  </div>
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
                    className={s.maps}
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
            <small
              className={fail || error ? s.aide + " " + s.erreur : s.aide}
            >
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
