export type VisitorStatus = "REGISTERED" | "CHECKED_IN" | "IN_FOREST" | "CHECKED_OUT" | "EMERGENCY_SOS";
export type ZoneRiskLevel = "SAFE" | "BUFFER" | "RESTRICTED";
export type IncidentType = "GEOFENCE_WARNING" | "ZONE_VIOLATION" | "EMERGENCY_SOS" | "LOW_BATTERY" | "SIGNAL_LOST";

export interface TrackerNode {
  id: number;
  label: string;
  visitorName: string;
  rfidUid: string;
  hardwareMac: string;
  checkInTime: string;
  lat: number;
  lng: number;
  batteryPct: number;
  batteryMv: number;
  rssi: number;
  snr: number;
  pdr: number;
  sos: boolean;
  zone: ZoneRiskLevel;
  lastPing: string;
  sequenceNumber: number;
  rawPayloadHex: string;
}

export interface GeofenceZone {
  id: string;
  name: string;
  riskLevel: ZoneRiskLevel;
  borderColor: string;
  fillColor: string;
  description: string;
  coordinates: [number, number][];
}

export interface IncidentLog {
  id: string;
  time: string;
  text: string;
  type: "info" | "warning" | "danger";
  unitId?: number;
  lat?: number;
  lng?: number;
}
