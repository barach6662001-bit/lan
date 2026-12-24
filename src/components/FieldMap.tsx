"use client";

import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { FieldRecord } from "@/types/agro";

interface FieldMapProps {
  fields: FieldRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function FieldMap({ fields, selectedId, onSelect }: FieldMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groupRef = useRef<L.LayerGroup | null>(null);
  const satLayerRef = useRef<L.TileLayer | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);
  const [basemap, setBasemap] = useState<"sat" | "osm">("sat");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [49.2331, 28.445],
      zoom: 12,
    });

    const sat = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      { attribution: "Esri Satellite • LAN GIS" }
    ).addTo(map);

    const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "OpenStreetMap • LAN GIS",
    });

    satLayerRef.current = sat;
    osmLayerRef.current = osm;
    groupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const sat = satLayerRef.current;
    const osm = osmLayerRef.current;
    if (!map || !sat || !osm) return;
    if (basemap === "sat") {
      if (map.hasLayer(osm)) map.removeLayer(osm);
      if (!map.hasLayer(sat)) sat.addTo(map);
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (!map.hasLayer(osm)) osm.addTo(map);
    }
  }, [basemap]);

  useEffect(() => {
    const group = groupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();
    const boundsList: L.LatLngBounds[] = [];

    fields.forEach((f, idx) => {
      const ndviVal = Number(f.ndvi || 0.75);
      const color = ndviVal >= 0.8 ? "#22c55e" : ndviVal >= 0.7 ? "#CEFA4D" : "#f59e0b";
      const isSelected = f.id === selectedId;

      if (f.geojson) {
        try {
         const geoLayer = L.geoJSON(f.geojson as unknown as Parameters<typeof L.geoJSON>[0], {
            style: {
              color: isSelected ? "#CEFA4D" : color,
              weight: isSelected ? 3.5 : 1.8,
              fillOpacity: isSelected ? 0.45 : 0.25,
            },
          });
          geoLayer.on("click", () => onSelect(f.id));
          geoLayer.bindTooltip(`${f.name} • ${f.crop} • ${f.area_ha} ha • NDVI ${ndviVal}`);
          geoLayer.addTo(group);
          const b = geoLayer.getBounds();
          if (b.isValid()) boundsList.push(b);
          return;
        } catch {
          // fallback below if GeoJSON malformed
        }
      }

      const lat = 49.22 + (idx % 3) * 0.015;
      const lng = 28.42 + Math.floor(idx / 3) * 0.025;
      const poly = L.polygon(
        [
          [lat, lng],
          [lat + 0.011, lng + 0.002],
          [lat + 0.01, lng + 0.019],
          [lat - 0.001, lng + 0.016],
        ],
        {
          color: isSelected ? "#CEFA4D" : color,
          weight: isSelected ? 3.5 : 1.8,
          fillOpacity: isSelected ? 0.45 : 0.25,
        }
      );
      poly.on("click", () => onSelect(f.id));
      poly.bindTooltip(`${f.name} • ${f.crop} • ${f.area_ha} ha • NDVI ${ndviVal}`);
      poly.addTo(group);
      boundsList.push(poly.getBounds());
    });

    if (boundsList.length > 0) {
      const combined = boundsList.reduce(
        (acc, b) => acc.extend(b),
        L.latLngBounds(boundsList[0].getSouthWest(), boundsList[0].getNorthEast())
      );
      if (combined.isValid()) {
        map.fitBounds(combined, { padding: [32, 32], maxZoom: 14 });
      }
    }
  }, [fields, selectedId, onSelect]);

  return (
    <div className="relative">
      <div className="absolute top-3 right-3 z-[400] flex rounded-lg border border-white/20 bg-obsidian/90 p-0.5 text-xs font-mono">
        <button
          type="button"
          onClick={() => setBasemap("sat")}
          className={`px-2.5 py-1 rounded ${basemap === "sat" ? "bg-volt text-obsidian font-bold" : "text-muted"}`}
        >
          Satellite
        </button>
        <button
          type="button"
          onClick={() => setBasemap("osm")}
          className={`px-2.5 py-1 rounded ${basemap === "osm" ? "bg-volt text-obsidian font-bold" : "text-muted"}`}
        >
          Map
        </button>
      </div>
      <div ref={containerRef} className="w-full h-[460px] rounded-2xl border border-white/10" />
    </div>
  );
}
