import type { TrackerNode, IncidentLog, VisitorHistoryRecord } from "./types";

export const DEMO_STORAGE_KEY = "smart_visitor_id_demo_v1";

export interface DemoPersistedState {
  nodes: TrackerNode[];
  checkedOutVisitors: VisitorHistoryRecord[];
  incidentLogs: IncidentLog[];
  selectedNodeId: number | null;
}

export const INITIAL_NODES: TrackerNode[] = [
  {
    id: 1,
    label: "ID-01 (Kawasan Atraksi Gajah)",
    visitorName: "Budi Santoso",
    phone: "0812-7788-9900",
    rfidUid: "E280-1160-5000",
    hardwareMac: "00:1A:2B:3C:4D:5E",
    checkInTime: "08:15 WIB",
    lat: -5.1212,
    lng: 105.7418,
    batteryPct: 88,
    batteryMv: 3950,
    rssi: -82,
    snr: 9.5,
    pdr: 99.4,
    sos: false,
    zone: "SAFE",
    lastPing: "Baru saja",
    sequenceNumber: 142,
    rawPayloadHex: "0103A84B0F2A",
    distanceMeters: 240,
  },
  {
    id: 2,
    label: "ID-02 (Tepi Danau Pemandian)",
    visitorName: "Siti Rahma",
    phone: "0813-8899-1122",
    rfidUid: "E280-1160-5001",
    hardwareMac: "00:1A:2B:3C:4D:5F",
    checkInTime: "09:00 WIB",
    lat: -5.1226,
    lng: 105.7412,
    batteryPct: 74,
    batteryMv: 3820,
    rssi: -94,
    snr: 6.2,
    pdr: 98.1,
    sos: false,
    zone: "BUFFER",
    lastPing: "1 mnt lalu",
    sequenceNumber: 98,
    rawPayloadHex: "0203A84B0F2B",
    distanceMeters: 520,
  },
  {
    id: 3,
    label: "ID-03 (Batas Hutan Rimba Barat)",
    visitorName: "Andi Wijaya",
    phone: "0821-5566-7788",
    rfidUid: "E280-1160-5002",
    hardwareMac: "00:1A:2B:3C:4D:60",
    checkInTime: "07:45 WIB",
    lat: -5.1222,
    lng: 105.7368,
    batteryPct: 42,
    batteryMv: 3650,
    rssi: -108,
    snr: 1.5,
    pdr: 92.8,
    sos: true,
    zone: "RESTRICTED",
    lastPing: "30 dtk lalu",
    sequenceNumber: 210,
    rawPayloadHex: "0303A84B0F2C",
    distanceMeters: 1180,
  },
];

export const INITIAL_CHECKED_OUT: VisitorHistoryRecord[] = [
  {
    id: "v-out-1",
    name: "Dian Permata",
    phone: "0821-6677-8899",
    rfidUid: "9D:3E:44:B2",
    trackerId: null,
    checkIn: "06:45 WIB",
    checkOut: "09:30 WIB",
    status: "CHECKED_OUT",
    duration: "2j 45m",
    distanceMeters: 1450,
    lastZone: "SAFE",
  },
];

export const INITIAL_LOGS: IncidentLog[] = [
  {
    id: "log-1",
    time: "09:12 WIB",
    text: "Peringatan SOS diterima dari Node ID-03 (Andi Wijaya) di batas Zona Inti SRS.",
    type: "danger",
    unitId: 3,
    lat: -5.1222,
    lng: 105.7368,
  },
  {
    id: "log-2",
    time: "09:05 WIB",
    text: "Node ID-02 memasuki zona buffer Tepi Danau Pemandian. Telemetri LoRa stabil.",
    type: "warning",
    unitId: 2,
    lat: -5.1226,
    lng: 105.7412,
  },
  {
    id: "log-3",
    time: "08:15 WIB",
    text: "Node ID-01 selesai check-in di Gerbang Posko & masuk jalur resmi.",
    type: "info",
    unitId: 1,
    lat: -5.1212,
    lng: 105.7418,
  },
];

export function getDefaultDemoState(): DemoPersistedState {
  return {
    nodes: INITIAL_NODES,
    checkedOutVisitors: INITIAL_CHECKED_OUT,
    incidentLogs: INITIAL_LOGS,
    selectedNodeId: INITIAL_NODES[0]?.id ?? null,
  };
}

export function loadDemoState(): DemoPersistedState {
  if (typeof window === "undefined") {
    return getDefaultDemoState();
  }
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return getDefaultDemoState();
    const parsed = JSON.parse(raw) as Partial<DemoPersistedState>;
    const nodes = Array.isArray(parsed.nodes) ? parsed.nodes : INITIAL_NODES;
    const checkedOutVisitors = Array.isArray(parsed.checkedOutVisitors)
      ? parsed.checkedOutVisitors
      : INITIAL_CHECKED_OUT;
    const incidentLogs = Array.isArray(parsed.incidentLogs)
      ? parsed.incidentLogs
      : INITIAL_LOGS;
    const selectedNodeId =
      typeof parsed.selectedNodeId === "number" &&
      nodes.some((n) => n.id === parsed.selectedNodeId)
        ? parsed.selectedNodeId
        : nodes[0]?.id ?? null;

    return { nodes, checkedOutVisitors, incidentLogs, selectedNodeId };
  } catch {
    return getDefaultDemoState();
  }
}

export function saveDemoState(state: DemoPersistedState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Abaikan quota error agar UI tetap lancar
  }
}

export function resetDemoState(): DemoPersistedState {
  const defaults = getDefaultDemoState();
  saveDemoState(defaults);
  return defaults;
}
