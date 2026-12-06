import type { QuayId, QuaySegment, Vessel } from '../types/berth';

export interface AisVesselRecord {
  mmsi: string;
  imo?: string;
  shipName: string;
  lat: number;
  lon: number;
  length: number; // LOA in meters
  heading?: number;
  speed?: number;
  navStatus?: string; // e.g., "Moored", "At Anchor", "Under Way"
  timestamp?: string;
}

export interface HambantotaAisConfig {
  apiKey: string;
  portCode: string; // LKHBA
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  maxSnapDistanceMeters: number;
  mooredOnly: boolean;
}

export const DEFAULT_HAMBANTOTA_AIS_CONFIG: HambantotaAisConfig = {
  apiKey: '',
  portCode: 'LKHBA',
  minLat: 6.105,
  maxLat: 6.135,
  minLon: 81.09,
  maxLon: 81.12,
  maxSnapDistanceMeters: 150,
  mooredOnly: true,
};

/**
 * Approximate GPS endpoints (lat, lon) for Hambantota International Port (LKHBA) quays
 * Used to project real-world AIS (lat, lon) onto the exact quay meterage (0m..lengthMeters).
 */
export const QUAY_GPS_ANCHORS: Record<
  QuayId,
  { start: { lat: number; lon: number }; end: { lat: number; lon: number } }
> = {
  service: {
    start: { lat: 6.1142, lon: 81.1062 },
    end: { lat: 6.1151, lon: 81.1062 },
  },
  east: {
    start: { lat: 6.1151, lon: 81.1062 },
    end: { lat: 6.1205, lon: 81.1062 },
  },
  angled: {
    start: { lat: 6.1205, lon: 81.1062 },
    end: { lat: 6.1214, lon: 81.1045 },
  },
  south: {
    start: { lat: 6.1214, lon: 81.1045 },
    end: { lat: 6.1214, lon: 81.0982 },
  },
  west: {
    start: { lat: 6.1214, lon: 81.0982 },
    end: { lat: 6.1250, lon: 81.0982 },
  },
  north: {
    start: { lat: 6.1250, lon: 81.0982 },
    end: { lat: 6.1250, lon: 81.1045 },
  },
};

const METERS_PER_DEG_LAT = 110574;
const METERS_PER_DEG_LON_AT_6N = 110680; // cos(6.12°) ≈ 0.9943 * 111320

function toLocalMeters(lat: number, lon: number, refLat = 6.12, refLon = 81.102) {
  return {
    x: (lon - refLon) * METERS_PER_DEG_LON_AT_6N,
    y: (lat - refLat) * METERS_PER_DEG_LAT,
  };
}

export interface ProjectedQuayMatch {
  quayId: QuayId;
  centerMeter: number;
  distanceFromQuayMeters: number;
  bowMeter: number;
  sternMeter: number;
}

/** Project an AIS (lat, lon) onto the closest quay segment and compute Bow/Stern meters */
export function projectAisVesselToQuay(
  ais: AisVesselRecord,
  quays: Record<QuayId, QuaySegment>
): ProjectedQuayMatch {
  const pt = toLocalMeters(ais.lat, ais.lon);
  let bestQuayId: QuayId = 'east';
  let bestT = 0.5;
  let bestDist = Infinity;

  (Object.keys(QUAY_GPS_ANCHORS) as QuayId[]).forEach((qId) => {
    const anchor = QUAY_GPS_ANCHORS[qId];
    const a = toLocalMeters(anchor.start.lat, anchor.start.lon);
    const b = toLocalMeters(anchor.end.lat, anchor.end.lon);
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const lenSq = vx * vx + vy * vy || 1;
    const rawT = ((pt.x - a.x) * vx + (pt.y - a.y) * vy) / lenSq;
    const t = Math.max(0, Math.min(1, rawT));
    const projX = a.x + t * vx;
    const projY = a.y + t * vy;
    const dist = Math.hypot(pt.x - projX, pt.y - projY);

    if (dist < bestDist) {
      bestDist = dist;
      bestQuayId = qId;
      bestT = t;
    }
  });

  const quay = quays[bestQuayId];
  const loa = ais.length > 10 ? ais.length : 150;
  const centerMeter = Math.round(bestT * quay.lengthMeters * 10) / 10;
  const half = loa / 2;

  // Determine bow vs stern direction using AIS heading if available
  const bowMeter = Math.max(0, Math.round((centerMeter - half) * 10) / 10);
  const sternMeter = Math.min(quay.lengthMeters, Math.round((centerMeter + half) * 10) / 10);

  return {
    quayId: bestQuayId,
    centerMeter,
    distanceFromQuayMeters: Math.round(bestDist),
    bowMeter,
    sternMeter,
  };
}

/** Convert an AIS vessel + projected quay match into our app's Vessel model */
export function aisRecordToVessel(
  ais: AisVesselRecord,
  match: ProjectedQuayMatch
): Vessel {
  const loa = Math.round((ais.length > 10 ? ais.length : 150) * 10) / 10;
  return {
    id: `ais-${ais.mmsi}`,
    name: ais.shipName || `MMSI ${ais.mmsi}`,
    loa,
    quayId: match.quayId,
    bowMeter: match.bowMeter,
    sternMeter: match.sternMeter,
    bowDirection: 'forward',
    color: '#0284c7',
    type: 'general',
    notes: `AIS MMSI: ${ais.mmsi}${ais.imo ? ` | IMO: ${ais.imo}` : ''} | ${ais.navStatus || 'Moored'}`,
  };
}

/**
 * Fetch live vessels in Hambantota Port bounding box from MarineTraffic API v8 (PS07 / exportvessels).
 * Requires a valid MarineTraffic API Key.
 */
export async function fetchMarineTrafficVessels(
  config: HambantotaAisConfig
): Promise<AisVesselRecord[]> {
  if (!config.apiKey.trim()) {
    throw new Error('MarineTraffic API Key is required.');
  }

  // MarineTraffic Export Vessels Custom Area (v:8) via Vite dev proxy (/api/marinetraffic)
  const url =
    `/api/marinetraffic/api/exportvessels/v:8/${encodeURIComponent(config.apiKey.trim())}` +
    `/MINLAT:${config.minLat}/MAXLAT:${config.maxLat}` +
    `/MINLON:${config.minLon}/MAXLON:${config.maxLon}` +
    `/timespan:60/msgtype:extended/protocol:jsono`;

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`MarineTraffic API error (${res.status}): ${text || res.statusText}`);
  }

  const data = await res.json();
  if (!Array.isArray(data)) {
    if (data?.errors) {
      throw new Error(JSON.stringify(data.errors));
    }
    throw new Error('Unexpected response format from MarineTraffic API.');
  }

  const navStatusLabel = (code: number | string | undefined) => {
    const n = Number(code);
    if (n === 5) return 'Moored';
    if (n === 1) return 'At Anchor';
    if (n === 0) return 'Under Way';
    return `Status ${code ?? 'Unknown'}`;
  };

  return data.map((row: Record<string, unknown>) => ({
    mmsi: String(row.MMSI ?? ''),
    imo: row.IMO ? String(row.IMO) : undefined,
    shipName: String(row.SHIPNAME ?? `MMSI ${row.MMSI ?? ''}`),
    lat: Number(row.LAT ?? 0),
    lon: Number(row.LON ?? 0),
    length: Number(row.LENGTH ?? 150),
    heading: row.HEADING !== undefined ? Number(row.HEADING) : undefined,
    speed: row.SPEED !== undefined ? Number(row.SPEED) / 10 : undefined,
    navStatus: navStatusLabel(row.STATUS as number | string | undefined),
    timestamp: row.TIMESTAMP ? String(row.TIMESTAMP) : undefined,
  }));
}

/** Sample Hambantota Port AIS data for testing GPS-to-Berth projection without an API key */
export const SAMPLE_HAMBANTOTA_AIS: AisVesselRecord[] = [
  {
    mmsi: '417000123',
    imo: '9451234',
    shipName: 'MSC PATNAREE III',
    lat: 6.1163,
    lon: 81.1063,
    length: 208,
    heading: 180,
    speed: 0,
    navStatus: 'Moored',
  },
  {
    mmsi: '417000456',
    imo: '9623456',
    shipName: 'MSC COLOMBO V',
    lat: 6.1188,
    lon: 81.1063,
    length: 294.3,
    heading: 180,
    speed: 0,
    navStatus: 'Moored',
  },
  {
    mmsi: '477123789',
    imo: '9711122',
    shipName: 'HOEGH RORO',
    lat: 6.1215,
    lon: 81.1032,
    length: 200,
    heading: 270,
    speed: 0,
    navStatus: 'Moored',
  },
  {
    mmsi: '355998877',
    imo: '9544321',
    shipName: 'CAPE UNITY',
    lat: 6.1235,
    lon: 81.0983,
    length: 289,
    heading: 0,
    speed: 0,
    navStatus: 'Moored',
  },
];

