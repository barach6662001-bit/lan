"use client";

import { useEffect, useRef, useState } from "react";
import type LType from "leaflet";
import type { FieldRecord } from "@/types/agro";
import { buildPolygonGeoJson } from "@/lib/geo";
import { CROP_COLORS } from "@/lib/techCards";

interface FieldMapProps {
  fields: FieldRecord[];
  selectedFieldId: string | null;
  onSelectField: (id: string) => void;
  drawMode: boolean;
  onFinishDraw: (geojson: Record<string, unknown>, areaHa: number) => void;
  onCancelDraw: () => void;
  lang: "uk" | "en";
}

export default function FieldMap({
  fields,
  selectedFieldId,
  onSelectField,
  drawMode,
  onFinishDraw,
  onCancelDraw,
  lang,
}: FieldMapProps) {
  const uk = lang === "uk";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LType.Map | null>(null);
  const leafletRef = useRef<typeof LType | null>(null);
  const fieldLayerRef = useRef<LType.LayerGroup | null>(null);
  const drawLayerRef = useRef<LType.LayerGroup | null>(null);
  const baseTileRef = useRef<LType.TileLayer | null>(null);

  const [mapStyle, setMapStyle] = useState<"satellite" | "streets">("satellite");
  const [drawPoints, setDrawPoints] = useState<[number, number][]>([]);
  const drawModeRef = useRef(drawMode);
  drawModeRef.current = drawMode;

  // Clear drawn points whenever drawMode turns off
  useEffect(() => {
    if (!drawMode) {
      setDrawPoints([]);
    }
  }, [drawMode]);

  // Initialize Leaflet map once
  useEffect(() => {
    let active = true;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current || mapRef.current) return;
      leafletRef.current = L;

      const map = L.map(containerRef.current, {
        center: [49.252, 28.365],
        zoom: 13,
        zoomControl: true,
      });

      const satLayer = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "Esri Satellite • LAN GIS", maxZoom: 19 }
      );
      satLayer.addTo(map);
      baseTileRef.current = satLayer;

      fieldLayerRef.current = L.layerGroup().addTo(map);
      drawLayerRef.current = L.layerGroup().addTo(map);

      map.on("click", (ev: LType.LeafletMouseEvent) => {
        if (!drawModeRef.current) return;
        setDrawPoints((prev) => [...prev, [ev.latlng.lat, ev.latlng.lng]]);
      });

      mapRef.current = map;
    })();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Switch tile base layer
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;
    if (baseTileRef.current) {
      map.removeLayer(baseTileRef.current);
    }
    const nextUrl =
      mapStyle === "satellite"
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
    const nextAttr = mapStyle === "satellite" ? "Esri Satellite • LAN GIS" : "OpenStreetMap • LAN GIS";
    const tile = L.tileLayer(nextUrl, { attribution: nextAttr, maxZoom: 19 });
    tile.addTo(map);
    baseTileRef.current = tile;
  }, [mapStyle]);

  // Render field polygons
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const group = fieldLayerRef.current;
    if (!L || !map || !group) return;

    group.clearLayers();
    const boundsList: LType.LatLngBounds[] = [];

    fields.forEach((f) => {
      if (!f.geojson) return;
      try {
        const isSelected = f.id === selectedFieldId;
        const color = CROP_COLORS[f.crop] || "#16A34A";
        const geoLayer = L.geoJSON(f.geojson as unknown as Parameters<typeof L.geoJSON>[0], {
          style: {
            color: isSelected ? "#B9F227" : color,
            weight: isSelected ? 3.5 : 2,
            fillColor: color,
            fillOpacity: isSelected ? 0.42 : 0.25,
          },
        });
        geoLayer.bindTooltip(`${f.name} (${f.crop} • ${f.area_ha} ha)`, { sticky: true });
        geoLayer.on("click", () => {
          if (!drawModeRef.current) onSelectField(f.id);
        });
        geoLayer.addTo(group);
        const b = geoLayer.getBounds();
        if (b.isValid()) boundsList.push(b);
      } catch {
        // skip invalid geojson
      }
    });

    if (boundsList.length > 0 && !drawMode) {
      const merged = boundsList.reduce((acc, b) => acc.extend(b), boundsList[0]);
      if (merged.isValid()) {
        map.fitBounds(merged, { padding: [32, 32], maxZoom: 15 });
      }
    }
  }, [fields, selectedFieldId, onSelectField, drawMode]);

  // Render active drawing vertices & preview polygon
  useEffect(() => {
    const L = leafletRef.current;
    const group = drawLayerRef.current;
    if (!L || !group) return;
    group.clearLayers();

    if (drawPoints.length === 0) return;

    drawPoints.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: 6,
        color: "#0F172A",
        fillColor: idx === 0 ? "#B9F227" : "#FFFFFF",
        fillOpacity: 1,
        weight: 2,
      }).addTo(group);
    });

    if (drawPoints.length >= 2) {
      L.polyline(drawPoints, { color: "#B9F227", weight: 2.5, dashArray: "6,6" }).addTo(group);
    }
    if (drawPoints.length >= 3) {
      L.polygon(drawPoints, {
        color: "#B9F227",
        fillColor: "#B9F227",
        fillOpacity: 0.28,
        weight: 2.5,
      }).addTo(group);
    }
  }, [drawPoints]);

  const liveArea = drawPoints.length >= 3 ? buildPolygonGeoJson(drawPoints).areaHa : 0;

  return (
    <div className="lan-map-shell rounded-2xl overflow-hidden border border-line bg-card shadow-soft">
      {/* Map toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-line bg-card2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMapStyle("satellite")}
            className={`px-2.5 py-1 rounded-lg font-medium transition ${
              mapStyle === "satellite"
                ? "bg-brand text-white shadow-sm"
                : "bg-card text-muted hover:text-ink border border-line"
            }`}
          >
            🛰️ {uk ? "Супутник" : "Satellite"}
          </button>
          <button
            type="button"
            onClick={() => setMapStyle("streets")}
            className={`px-2.5 py-1 rounded-lg font-medium transition ${
              mapStyle === "streets"
                ? "bg-brand text-white shadow-sm"
                : "bg-card text-muted hover:text-ink border border-line"
            }`}
          >
            🗺️ {uk ? "Карта" : "Streets"}
          </button>
        </div>

        {drawMode ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-brand dark:text-brand-volt font-semibold">
              {uk
                ? `Точок: ${drawPoints.length} • Площа: ${liveArea} га`
                : `Points: ${drawPoints.length} • Area: ${liveArea} ha`}
            </span>
            <button
              type="button"
              disabled={drawPoints.length === 0}
              onClick={() => setDrawPoints((prev) => prev.slice(0, -1))}
              className="px-2.5 py-1 rounded-lg border border-line bg-card text-ink disabled:opacity-40"
            >
              ↩ {uk ? "Назад" : "Undo"}
            </button>
            <button
              type="button"
              disabled={drawPoints.length < 3}
              onClick={() => {
                const res = buildPolygonGeoJson(drawPoints);
                onFinishDraw(res.geojson, res.areaHa);
              }}
              className="px-3 py-1 rounded-lg bg-brand text-white font-semibold disabled:opacity-40"
            >
              ✓ {uk ? "Зберегти контур" : "Finish Contour"}
            </button>
            <button
              type="button"
              onClick={onCancelDraw}
              className="px-2.5 py-1 rounded-lg border border-rose-300 text-rose-600 dark:text-rose-400"
            >
              ✕
            </button>
          </div>
        ) : (
          <div className="text-[11px] text-muted">
            {uk
              ? "Клікніть по полю для паспорта або натисніть «Намалювати поле»"
              : "Click a field to inspect or click 'Draw Field' to sketch contour"}
          </div>
        )}
      </div>

      {drawMode && (
        <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/60 border-b border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
          ✏️{" "}
          {uk
            ? "Режим малювання активний: ставте точки по кутах поля прямо на супутниковій карті (мінімум 3 точки), потім натисніть «Зберегти контур»."
            : "Drawing mode active: click field corners on the satellite map (min 3 points), then click 'Finish Contour'."}
        </div>
      )}

      <div
        ref={containerRef}
        className={`w-full h-[460px] ${drawMode ? "cursor-crosshair" : "cursor-grab"}`}
      />
    </div>
  );
}
