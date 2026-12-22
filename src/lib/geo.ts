// Pure TypeScript KML / GeoJSON parser & geodesic hectare calculator (no external deps)

export interface ParsedContour {
  geojson: Record<string, unknown>;
  areaHa: number;
}

function ringAreaSqMeters(ring: [number, number][]): number {
  if (ring.length < 3) return 0;
  const R = 6378137;
  let area = 0;
  for (let i = 0; i < ring.length; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % ring.length];
    const lon1 = (p1[0] * Math.PI) / 180;
    const lat1 = (p1[1] * Math.PI) / 180;
    const lon2 = (p2[0] * Math.PI) / 180;
    const lat2 = (p2[1] * Math.PI) / 180;
    area += (lon2 - lon1) * (2 + Math.sin(lat1) + Math.sin(lat2));
  }
  return Math.abs((area * R * R) / 2);
}

function extractFirstRing(obj: Record<string, unknown>): [number, number][] | null {
  if (obj.type === "FeatureCollection" && Array.isArray(obj.features) && obj.features.length > 0) {
    return extractFirstRing(obj.features[0] as Record<string, unknown>);
  }
  if (obj.type === "Feature" && obj.geometry && typeof obj.geometry === "object") {
    return extractFirstRing(obj.geometry as Record<string, unknown>);
  }
  if (obj.type === "Polygon" && Array.isArray(obj.coordinates) && Array.isArray(obj.coordinates[0])) {
    return obj.coordinates[0] as [number, number][];
  }
  if (
    obj.type === "MultiPolygon" &&
    Array.isArray(obj.coordinates) &&
    Array.isArray(obj.coordinates[0]) &&
    Array.isArray(obj.coordinates[0][0])
  ) {
    return obj.coordinates[0][0] as [number, number][];
  }
  return null;
}

export function parseContourFile(filename: string, rawText: string): ParsedContour {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".kml")) {
    const parser = new DOMParser();
    const xml = parser.parseFromString(rawText, "text/xml");
    const coordNode = xml.getElementsByTagName("coordinates")[0];
    if (!coordNode || !coordNode.textContent) {
      throw new Error("No <coordinates> found in KML file");
    }
    const pairs = coordNode.textContent
      .trim()
      .split(/\s+/)
      .map((chunk): [number, number] | null => {
        const parts = chunk.split(",").map(Number);
        if (parts.length >= 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
          return [parts[0], parts[1]];
        }
        return null;
      })
      .filter((p): p is [number, number] => p !== null);

    if (pairs.length < 3) {
      throw new Error("KML polygon needs at least 3 points");
    }
    const geojson: Record<string, unknown> = {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [pairs],
      },
      properties: { source: filename },
    };
    const areaHa = Math.round((ringAreaSqMeters(pairs) / 10000) * 100) / 100;
    return { geojson, areaHa };
  }

  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  const ring = extractFirstRing(parsed);
  const areaHa = ring ? Math.round((ringAreaSqMeters(ring) / 10000) * 100) / 100 : 0;
  return { geojson: parsed, areaHa };
}
