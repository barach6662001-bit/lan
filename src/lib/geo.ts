export interface ParsedContour {
  geojson: Record<string, unknown>;
  areaHa: number;
}

/**
 * Calculate spherical polygon area in hectares from [lng, lat] ring coordinates.
 */
export function ringAreaHectares(coords: [number, number][]): number {
  if (coords.length < 3) return 0;
  const R = 6378137;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  let total = 0;
  const ring =
    coords[0][0] === coords[coords.length - 1][0] && coords[0][1] === coords[coords.length - 1][1]
      ? coords
      : [...coords, coords[0]];

  for (let i = 0; i < ring.length - 1; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[i + 1];
    total += toRad(lon2 - lon1) * (2 + Math.sin(toRad(lat1)) + Math.sin(toRad(lat2)));
  }
  const sqMeters = Math.abs((total * R * R) / 2);
  return Math.round((sqMeters / 10000) * 100) / 100;
}

export function buildPolygonGeoJson(latLngs: [number, number][]): ParsedContour {
  const ring: [number, number][] = latLngs.map(([lat, lng]) => [
    Math.round(lng * 1000000) / 1000000,
    Math.round(lat * 1000000) / 1000000,
  ]);
  if (ring.length >= 3) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]]);
    }
  }
  return {
    geojson: {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [ring],
      },
      properties: {},
    },
    areaHa: ringAreaHectares(ring),
  };
}

export function parseContourFile(filename: string, rawText: string): ParsedContour {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".geojson") || lower.endsWith(".json")) {
    const obj = JSON.parse(rawText) as Record<string, unknown>;
    let ring: [number, number][] = [];
    const extractFromGeom = (g: Record<string, unknown> | undefined) => {
      if (!g) return;
      if (g.type === "Polygon" && Array.isArray(g.coordinates)) {
        const outer = g.coordinates[0] as number[][];
        if (Array.isArray(outer)) ring = outer.map((p) => [Number(p[0]), Number(p[1])]);
      } else if (g.type === "MultiPolygon" && Array.isArray(g.coordinates)) {
        const firstPoly = (g.coordinates[0] as number[][][])?.[0];
        if (Array.isArray(firstPoly)) ring = firstPoly.map((p) => [Number(p[0]), Number(p[1])]);
      }
    };
    if (obj.type === "FeatureCollection" && Array.isArray(obj.features) && obj.features.length > 0) {
      const f0 = obj.features[0] as Record<string, unknown>;
      extractFromGeom(f0.geometry as Record<string, unknown>);
      return { geojson: f0, areaHa: ringAreaHectares(ring) };
    }
    if (obj.type === "Feature") {
      extractFromGeom(obj.geometry as Record<string, unknown>);
      return { geojson: obj, areaHa: ringAreaHectares(ring) };
    }
    extractFromGeom(obj);
    return { geojson: { type: "Feature", geometry: obj, properties: {} }, areaHa: ringAreaHectares(ring) };
  }

  // KML parser
  const match = rawText.match(/<coordinates>([\s\S]*?)<\/coordinates>/i);
  if (!match) {
    throw new Error("KML file does not contain <coordinates> tag");
  }
  const pairs = match[1]
    .trim()
    .split(/\s+/)
    .map((chunk) => chunk.split(",").map(Number))
    .filter((nums) => nums.length >= 2 && !Number.isNaN(nums[0]) && !Number.isNaN(nums[1]))
    .map((nums): [number, number] => [nums[0], nums[1]]);

  if (pairs.length < 3) {
    throw new Error("Not enough polygon coordinates in KML");
  }

  return {
    geojson: {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [pairs],
      },
      properties: {},
    },
    areaHa: ringAreaHectares(pairs),
  };
}
