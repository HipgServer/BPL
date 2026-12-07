import type { BerthPlanState, BollardDefinition, Point2D, QuayId, QuaySegment, Vessel } from '../types/berth';

export const DEFAULT_TERMINAL_STATE: BerthPlanState = {
  updatedAt: new Date().toISOString(),
  structure: {
    docRef: 'QR/OPS/013 - L4',
    title: 'Berth Plan Layout',
    planDate: new Date().toISOString().slice(0, 10),
    shift: 'Day Shift (07:00 - 19:00)',
    showConveyBelt: true,
    conveyBeltLabel: 'CONVEY BELT',
    quays: {
      service: {
        id: 'service',
        name: 'Service Berth (105m)',
        lengthMeters: 105,
        start: { x: 1180, y: 1430 }, // 0m at bottom (B01)
        end: { x: 1180, y: 1300 },   // 105m at top (B10, before Berth 01)
        waterNormal: { x: 1, y: 0 },
        landNormal: { x: -1, y: 0 },
        bollardStartNum: 1,
        bollardEndNum: 8,
        bollardStepMeters: 15,
        bollardPrefix: 'SB',
      },
      east: {
        id: 'east',
        name: 'East Quay (Berth 01 & 02)',
        lengthMeters: 600,
        start: { x: 1180, y: 1300 }, // 0m at bottom
        end: { x: 1180, y: 580 },    // 600m at top
        waterNormal: { x: 1, y: 0 },
        landNormal: { x: -1, y: 0 },
        bollardStartNum: 1,
        bollardEndNum: 27,
        bollardStepMeters: 22,
      },
      angled: {
        id: 'angled',
        name: 'Angled Quay (Berth 03)',
        lengthMeters: 208,
        start: { x: 1180, y: 580 },  // 0m (B28)
        end: { x: 980, y: 480 },     // 208m (B41)
        waterNormal: { x: 0.4472, y: -0.8944 },
        landNormal: { x: -0.4472, y: 0.8944 },
        bollardStartNum: 28,
        bollardEndNum: 41,
        bollardStepMeters: 15,
      },
      south: {
        id: 'south',
        name: 'South Quay (Berth 04 - 06)',
        lengthMeters: 700,
        start: { x: 980, y: 480 },   // 0m at east end (B42)
        end: { x: 140, y: 480 },     // 700m at west end (B99)
        waterNormal: { x: 0, y: -1 },
        landNormal: { x: 0, y: 1 },
        bollardStartNum: 42,
        bollardEndNum: 99,
        bollardStepMeters: 12,
      },
      west: {
        id: 'west',
        name: 'West Quay (Berth 08)',
        lengthMeters: 400,
        start: { x: 140, y: 480 },   // 0m at bottom
        end: { x: 140, y: 80 },      // 400m at top
        waterNormal: { x: 1, y: 0 },
        landNormal: { x: -1, y: 0 },
        bollardStartNum: 100,
        bollardEndNum: 123,
        bollardStepMeters: 17,
      },
      north: {
        id: 'north',
        name: 'North Quay (Berth 09 - 11)',
        lengthMeters: 700,
        start: { x: 140, y: 80 },    // 0m at west end (B124)
        end: { x: 980, y: 80 },      // 700m at east end (B161)
        waterNormal: { x: 0, y: 1 },
        landNormal: { x: 0, y: -1 },
        bollardStartNum: 124,
        bollardEndNum: 161,
        bollardStepMeters: 18.5,
      },
    },
    berths: [
      { id: 'service-berth', name: 'Service Berth 105m', quayId: 'service', startMeter: 0, endMeter: 105, color: '#475569' },
      { id: 'berth-01', name: 'Berth 01', quayId: 'east', startMeter: 0, endMeter: 260, color: '#1e3a8a' },
      { id: 'berth-02', name: 'Berth 02', quayId: 'east', startMeter: 260, endMeter: 600, color: '#1e3a8a' },
      { id: 'berth-03', name: 'Berth 03 - 208m', quayId: 'angled', startMeter: 0, endMeter: 208, color: '#1e3a8a' },
      { id: 'berth-04', name: 'Berth 04', quayId: 'south', startMeter: 0, endMeter: 240, color: '#1e3a8a' },
      { id: 'berth-05', name: 'Berth 05', quayId: 'south', startMeter: 240, endMeter: 470, color: '#1e3a8a' },
      { id: 'berth-06', name: 'Berth 06', quayId: 'south', startMeter: 470, endMeter: 700, color: '#1e3a8a' },
      { id: 'berth-08', name: 'Berth 08', quayId: 'west', startMeter: 0, endMeter: 400, color: '#1e3a8a' },
      { id: 'berth-09', name: 'Berth 09', quayId: 'north', startMeter: 0, endMeter: 230, color: '#1e3a8a' },
      { id: 'berth-10', name: 'Berth 10', quayId: 'north', startMeter: 230, endMeter: 470, color: '#1e3a8a' },
      { id: 'berth-11', name: 'Berth 11', quayId: 'north', startMeter: 470, endMeter: 700, color: '#1e3a8a' },
    ],
  },
  vessels: [
    {
      id: 'v-msc-patnaree',
      name: 'MSC PATNAREE III',
      loa: 208,
      quayId: 'east',
      bowMeter: 33,
      sternMeter: 241,
      bowDirection: 'reverse',
      color: '#4f86c6',
      type: 'container',
      notes: 'Berth 01',
    },
    {
      id: 'v-msc-colombo',
      name: 'MSC COLOMBO V',
      loa: 294.3,
      quayId: 'east',
      bowMeter: 271,
      sternMeter: 565.3,
      bowDirection: 'reverse',
      color: '#4f86c6',
      type: 'container',
      notes: 'Berth 02',
    },
    {
      id: 'v-roro',
      name: 'RORO',
      loa: 200,
      quayId: 'south',
      bowMeter: 40,
      sternMeter: 240,
      bowDirection: 'forward',
      color: '#5b9bd5',
      type: 'roro',
      notes: 'Berth 04',
    },
    {
      id: 'v-mv-empress',
      name: 'MV.EMPRESS',
      loa: 210.8,
      quayId: 'south',
      bowMeter: 532,
      sternMeter: 321.2,
      gangwayMeter: 428,
      bowDirection: 'forward',
      color: '#5b9bd5',
      type: 'bulk',
      notes: 'Berth 05 / 06',
    },
    {
      id: 'v-cape-unity',
      name: 'CAPE UNITY',
      loa: 289,
      quayId: 'west',
      bowMeter: 384,
      sternMeter: 95,
      bowDirection: 'forward',
      color: '#4f86c6',
      type: 'bulk',
      notes: 'Berth 08',
    },
    {
      id: 'v-svetah-venetia',
      name: 'SVETAH VENETIA',
      loa: 214,
      quayId: 'north',
      bowMeter: 100,
      sternMeter: 314,
      bowDirection: 'forward',
      color: '#4f86c6',
      type: 'general',
      notes: 'Berth 09 / 10',
    },
    {
      id: 'v-he-ping',
      name: 'HE PING ZHI LU',
      loa: 100,
      quayId: 'north',
      bowMeter: 360,
      sternMeter: 460,
      bowDirection: 'forward',
      color: '#4f86c6',
      type: 'general',
      notes: 'Berth 10 / 11',
    },
  ],
  cranes: [
    {
      id: 'qc-01',
      name: 'QC #01',
      quayId: 'east',
      meter: 108,
      widthMeters: 28,
      rightBufferMeter: 108,
      assignedVesselId: 'v-msc-patnaree',
      color: '#0f4c81',
      active: true,
    },
    {
      id: 'qc-02',
      name: 'QC #02',
      quayId: 'east',
      meter: 165,
      widthMeters: 28,
      leftBufferMeter: 165,
      assignedVesselId: 'v-msc-patnaree',
      color: '#0f4c81',
      active: true,
    },
    {
      id: 'qc-03',
      name: 'QC #03',
      quayId: 'east',
      meter: 313,
      widthMeters: 29,
      rightBufferMeter: 313,
      assignedVesselId: 'v-msc-colombo',
      color: '#dc2626',
      active: true,
    },
    {
      id: 'qc-04',
      name: 'QC #04',
      quayId: 'east',
      meter: 355,
      widthMeters: 29,
      showCallout: false,
      assignedVesselId: 'v-msc-colombo',
      color: '#dc2626',
      active: true,
    },
    {
      id: 'qc-05',
      name: 'QC #05',
      quayId: 'east',
      meter: 392,
      widthMeters: 29,
      showCallout: false,
      assignedVesselId: 'v-msc-colombo',
      color: '#dc2626',
      active: true,
    },
    {
      id: 'qc-06',
      name: 'QC #06',
      quayId: 'east',
      meter: 427,
      widthMeters: 29,
      leftBufferMeter: 427,
      assignedVesselId: 'v-msc-colombo',
      color: '#dc2626',
      active: true,
    },
    {
      id: 'qc-07',
      name: 'QC #07',
      quayId: 'south',
      meter: 380,
      widthMeters: 28,
      assignedVesselId: 'v-mv-empress',
      color: '#0f4c81',
      active: true,
    },
    {
      id: 'qc-08',
      name: 'QC #08',
      quayId: 'south',
      meter: 485,
      widthMeters: 28,
      assignedVesselId: 'v-mv-empress',
      color: '#0f4c81',
      active: true,
    },
    {
      id: 'qc-09',
      name: 'QC #09',
      quayId: 'west',
      meter: 180,
      widthMeters: 28,
      assignedVesselId: 'v-cape-unity',
      color: '#0f4c81',
      active: true,
    },
  ],
};

/** Generate bollard definitions for a quay segment */
export function generateQuayBollards(quay: QuaySegment): BollardDefinition[] {
  const count = Math.max(1, quay.bollardEndNum - quay.bollardStartNum + 1);
  const prefix = quay.bollardPrefix ?? 'B';
  const bollards: BollardDefinition[] = [];
  for (let i = 0; i < count; i++) {
    const num = quay.bollardStartNum + i;
    const id = `${prefix}${String(num).padStart(2, '0')}`;
    const ratio = count === 1 ? 0.5 : i / (count - 1);
    const meter = Math.round(ratio * quay.lengthMeters * 10) / 10;
    bollards.push({ id, quayId: quay.id, meter });
  }
  return bollards;
}

/** Convert a meter position along a quay to 2D SVG coordinates */
export function meterToPoint(quay: QuaySegment, meter: number, normalOffset = 0): Point2D {
  const t = quay.lengthMeters > 0 ? meter / quay.lengthMeters : 0;
  const baseX = quay.start.x + (quay.end.x - quay.start.x) * t;
  const baseY = quay.start.y + (quay.end.y - quay.start.y) * t;
  return {
    x: baseX + quay.waterNormal.x * normalOffset,
    y: baseY + quay.waterNormal.y * normalOffset,
  };
}

/** Angle in degrees of the quay direction vector (from start to end) */
export function quayAngleDeg(quay: QuaySegment): number {
  return (Math.atan2(quay.end.y - quay.start.y, quay.end.x - quay.start.x) * 180) / Math.PI;
}

/** Find nearest bollard label for a given meter on a quay */
export function getNearestBollard(quay: QuaySegment, meter: number): string {
  const bollards = generateQuayBollards(quay);
  let best = bollards[0];
  let bestDist = Infinity;
  for (const b of bollards) {
    const d = Math.abs(b.meter - meter);
    if (d < bestDist) {
      bestDist = d;
      best = b;
    }
  }
  return best ? best.id : '';
}

/** Find overlapping vessel pairs on the same quay */
export function findVesselOverlaps(vessels: Vessel[]): Set<string> {
  const overlapping = new Set<string>();
  const byQuay: Partial<Record<QuayId, Vessel[]>> = {};
  for (const v of vessels) {
    byQuay[v.quayId] = byQuay[v.quayId] || [];
    byQuay[v.quayId]!.push(v);
  }
  for (const list of Object.values(byQuay)) {
    if (!list) continue;
    for (let i = 0; i < list.length; i++) {
      const aMin = Math.min(list[i].bowMeter, list[i].sternMeter);
      const aMax = Math.max(list[i].bowMeter, list[i].sternMeter);
      for (let j = i + 1; j < list.length; j++) {
        const bMin = Math.min(list[j].bowMeter, list[j].sternMeter);
        const bMax = Math.max(list[j].bowMeter, list[j].sternMeter);
        if (aMin < bMax && bMin < aMax) {
          overlapping.add(list[i].id);
          overlapping.add(list[j].id);
        }
      }
    }
  }
  return overlapping;
}

/** Compute gaps between adjacent vessels on each quay */
export function computeQuayGaps(vessels: Vessel[], quayId: QuayId): Array<{ fromMeter: number; toMeter: number; gapMeters: number }> {
  const list = vessels
    .filter((v) => v.quayId === quayId)
    .map((v) => ({
      min: Math.min(v.bowMeter, v.sternMeter),
      max: Math.max(v.bowMeter, v.sternMeter),
    }))
    .sort((a, b) => a.min - b.min);

  const gaps: Array<{ fromMeter: number; toMeter: number; gapMeters: number }> = [];
  for (let i = 0; i < list.length - 1; i++) {
    const gap = Math.round((list[i + 1].min - list[i].max) * 10) / 10;
    if (gap > 0) {
      gaps.push({ fromMeter: list[i].max, toMeter: list[i + 1].min, gapMeters: gap });
    }
  }
  return gaps;
}
