export type VisitorStatus = "REGISTERED" | "CHECKED_IN" | "IN_FOREST" | "CHECKED_OUT" | "EMERGENCY_SOS";
export type ZoneRiskLevel = "SAFE" | "BUFFER" | "RESTRICTED";
export type IncidentType = "GEOFENCE_WARNING" | "ZONE_VIOLATION" | "EMERGENCY_SOS" | "LOW_BATTERY" | "SIGNAL_LOST";

export interface TrackerNode {
  id: number;
  label: string;
  visitorName: string;
  phone?: string;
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
  isSimulating?: boolean;
  routeIndex?: number;
  trail?: [number, number][];
  distanceMeters?: number;
  speedKmh?: number;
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

export interface NrfGpsLog {
  id: string;
  trackerId: number;
  visitorName?: string;
  lat: number;
  lng: number;
  sos: boolean;
  seq: number;
  rawPayload?: string;
  source: "USB_NRF" | "MQTT_NRF";
  recordedAt: string;
  recordedAtMs?: number;
}

export interface VisitorHistoryRecord {
  id: string;
  name: string;
  phone: string;
  rfidUid: string;
  trackerId: number | null;
  checkIn: string;
  checkOut: string;
  status: "IN_FOREST" | "CHECKED_OUT";
  duration?: string;
  distanceMeters?: number;
  lastZone?: ZoneRiskLevel;
  lastLat?: number;
  lastLng?: number;
}
