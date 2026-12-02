import type { TrackerNode, IncidentLog, VisitorHistoryRecord } from "./types";

export const DEMO_STORAGE_KEY = "smart_visitor_id_demo_v1";

export interface DemoPersistedState {
  nodes: TrackerNode[];
  checkedOutVisitors: VisitorHistoryRecord[];
  incidentLogs: IncidentLog[];
  selectedNodeId: number | null;
}

export const INITIAL_NODES: TrackerNode[] = [];

export const INITIAL_CHECKED_OUT: VisitorHistoryRecord[] = [];

export const INITIAL_LOGS: IncidentLog[] = [];

const DUMMY_RFID_UIDS = new Set([
  "E280-1160-5000",
  "E280-1160-5001",
  "E280-1160-5002",
  "9D:3E:44:B2",
]);
const DUMMY_LOG_IDS = new Set(["log-1", "log-2", "log-3"]);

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
    const nodes = (Array.isArray(parsed.nodes) ? parsed.nodes : INITIAL_NODES).filter(
      (n) => !DUMMY_RFID_UIDS.has(n.rfidUid)
    );
    const checkedOutVisitors = (
      Array.isArray(parsed.checkedOutVisitors)
        ? parsed.checkedOutVisitors
        : INITIAL_CHECKED_OUT
    ).filter((v) => !DUMMY_RFID_UIDS.has(v.rfidUid));
    const incidentLogs = (
      Array.isArray(parsed.incidentLogs) ? parsed.incidentLogs : INITIAL_LOGS
    ).filter((l) => !DUMMY_LOG_IDS.has(l.id));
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
