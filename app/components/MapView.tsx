"use client";

import { useEffect } from "react";
import { APIProvider, Map, Marker, useApiIsLoaded, useMap } from "@vis.gl/react-google-maps";

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title?: string;
  /** Optional image URL (e.g. an SVG data URL) used instead of the default red pin. */
  icon?: string;
  /** Icon size in px (square). */
  iconSize?: number;
  onClick?: () => void;
}

type LatLng = { lat: number; lng: number };
type MapStyle = { featureType?: string; elementType?: string; stylers: Record<string, string>[] };

/** The bits of the Maps JS API used here. The full @types/google.maps package isn't installed. */
interface GMaps {
  Size: new (w: number, h: number) => unknown;
  Point: new (x: number, y: number) => unknown;
  LatLngBounds: new () => { extend: (p: LatLng) => void };
  Polyline: new (opts: Record<string, unknown>) => { setMap: (m: unknown) => void };
}
const gm = () => (window as unknown as { google: { maps: GMaps } }).google.maps;

/** Night palette for dark mode (classic styled map, so no Map ID is needed). */
const DARK_STYLE: MapStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#1b2333" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8a94a8" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#141b28" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2c3650" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#3a4766" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0f1726" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];
const LIGHT_STYLE: MapStyle[] = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];

/** Markers are drawn once the Maps script is loaded, so custom icons can use google.maps.Size. */
function Markers({ markers }: { markers: MapMarker[] }) {
  const loaded = useApiIsLoaded();
  if (!loaded) return null;
  return (
    <>
      {markers.map((m) => {
        const s = m.iconSize ?? 44;
        return (
          <Marker
            key={m.id}
            position={{ lat: m.lat, lng: m.lng }}
            title={m.title}
            onClick={m.onClick}
            icon={m.icon ? { url: m.icon, scaledSize: new (gm().Size)(s, s), anchor: new (gm().Point)(s / 2, s / 2) } as never : undefined}
          />
        );
      })}
    </>
  );
}

/** Fits the view to the given points and, if asked, draws a dashed line through them. */
function FitAndLine({ points, line }: { points: LatLng[]; line: boolean }) {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`).join("|");
  useEffect(() => {
    if (!map || points.length < 2) return;
    const g = gm();
    const b = new g.LatLngBounds();
    points.forEach((p) => b.extend(p));
    map.fitBounds(b as never, { top: 110, bottom: 70, left: 50, right: 50 });
    if (!line) return;
    const poly = new g.Polyline({
      path: points,
      strokeOpacity: 0,
      icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 1, strokeColor: "#1A7FF5", strokeWeight: 4, scale: 3 }, offset: "0", repeat: "14px" }],
      map,
    });
    return () => poly.setMap(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands in for the points
  }, [map, key, line]);
  return null;
}

export default function MapView({
  center,
  markers = [],
  zoom = 12,
  height = 360,
  fit = false,
  line = false,
  dark = false,
  className = "rounded-2xl",
}: {
  center: { lat: number; lng: number };
  markers?: MapMarker[];
  zoom?: number;
  height?: number | string;
  /** Zoom so every marker is in view. */
  fit?: boolean;
  /** Draw a dashed route line through the markers, in order (needs fit). */
  line?: boolean;
  dark?: boolean;
  className?: string;
}) {
  if (!KEY) {
    // No Google key: fall back to OpenStreetMap's own embed (free, attributed) so people still see a map.
    if (markers.length || center) {
      const pts = markers.length ? markers : [{ ...center, id: "c" }];
      const lats = pts.map((p) => p.lat);
      const lngs = pts.map((p) => p.lng);
      const pad = 0.006;
      const bbox = [Math.min(...lngs) - pad, Math.min(...lats) - pad, Math.max(...lngs) + pad, Math.max(...lats) + pad].map((n) => n.toFixed(5)).join(",");
      const mk = pts[0];
      return (
        <div className={`${className} overflow-hidden`} style={{ height }}>
          <iframe
            title="Map"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${mk.lat.toFixed(5)},${mk.lng.toFixed(5)}`}
            className="h-full w-full border-0"
            style={dark ? { filter: "invert(.92) hue-rotate(180deg) saturate(.6) brightness(.95)" } : undefined}
            loading="lazy"
          />
        </div>
      );
    }
  }
  return (
    <div className={`${className} overflow-hidden`} style={{ height }}>
      <APIProvider apiKey={KEY}>
        <Map
          {...(fit && markers.length > 1 ? { defaultCenter: center } : { center })}
          defaultZoom={zoom}
          gestureHandling="greedy"
          disableDefaultUI
          styles={dark ? DARK_STYLE : LIGHT_STYLE}
          style={{ width: "100%", height: "100%" }}
        >
          <Markers markers={markers} />
          {fit && <FitAndLine points={markers.map((m) => ({ lat: m.lat, lng: m.lng }))} line={line} />}
        </Map>
      </APIProvider>
    </div>
  );
}
