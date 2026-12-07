export type QuayId = 'service' | 'east' | 'angled' | 'south' | 'west' | 'north';

export interface Point2D {
  x: number;
  y: number;
}

export interface BerthDefinition {
  id: string;
  name: string;
  quayId: QuayId;
  startMeter: number;
  endMeter: number;
  color?: string;
}

export interface BollardDefinition {
  id: string; // e.g., "B02"
  quayId: QuayId;
  meter: number;
}

export interface QuaySegment {
  id: QuayId;
  name: string;
  lengthMeters: number;
  /** Start point (meter = 0) in SVG world coordinates */
  start: Point2D;
  /** End point (meter = lengthMeters) in SVG world coordinates */
  end: Point2D;
  /** Unit normal pointing from quay edge INTO the water */
  waterNormal: Point2D;
  /** Unit normal pointing from quay edge INTO the land */
  landNormal: Point2D;
  bollardStartNum: number;
  bollardEndNum: number;
  bollardStepMeters: number;
  bollardPrefix?: string;
}

export interface Vessel {
  id: string;
  name: string;
  loa: number; // Length Overall in meters
  beam?: number; // Vessel width (Beam) in meters
  quayId: QuayId;
  bowMeter: number; // Bow position in meters along quay
  sternMeter: number; // Stern position in meters along quay
  gangwayMeter?: number;
  bridgeFromBowMeters?: number; // Distance from Bow to Captain's Bridge (m)
  bridgeFromSternMeters?: number; // Distance from Stern to Captain's Bridge (m)
  bowBollardId?: string; // Specific bollard ID for bow mooring rope
  sternBollardId?: string; // Specific bollard ID for stern mooring rope
  bowDirection: 'forward' | 'reverse'; // forward: bow at bowMeter -> stern at sternMeter
  color: string;
  type: 'container' | 'bulk' | 'roro' | 'tanker' | 'general';
  notes?: string;
}

export interface QuayCrane {
  id: string;
  name: string; // e.g. "QC #01"
  quayId: QuayId;
  meter: number; // Center position along quay
  widthMeters?: number; // Crane span/width along quay (e.g. 28m or 29m)
  leftBufferMeter?: number;
  rightBufferMeter?: number;
  showCallout?: boolean; // Whether to show buffer/position callout bubble
  boomUp?: boolean; // Whether crane boom is raised (Boom Up)
  assignedVesselId?: string;
  color: string;
  active: boolean;
}

export interface TerminalStructure {
  docRef: string;
  title: string;
  planDate: string;
  shift: string;
  showConveyBelt: boolean;
  conveyBeltLabel: string;
  quays: Record<QuayId, QuaySegment>;
  berths: BerthDefinition[];
}

export interface BerthPlanState {
  structure: TerminalStructure;
  vessels: Vessel[];
  cranes: QuayCrane[];
  updatedAt: string;
}

export interface SavedPlanSnapshot {
  id: string;
  name: string;
  savedAt: string;
  state: BerthPlanState;
}

