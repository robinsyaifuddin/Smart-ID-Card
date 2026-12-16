import React, { useState, useMemo, useEffect, memo } from "react";
import {
  Users,
  AlertTriangle,
  MapPin,
  RotateCcw,
  CheckCircle2,
  Navigation,
  Table2,
  X,
} from "lucide-react";
import type { TrackerNode, VisitorHistoryRecord, IncidentLog, NrfGpsLog, ZoneRiskLevel } from "@/lib/types";
import ExcelDataTable, { type ExcelColumnDef, type ExcelFilterDef } from "@/components/ExcelDataTable";

interface AnalyticsReportProps {
  nodes?: TrackerNode[];
  checkedOutVisitors?: VisitorHistoryRecord[];
  incidentLogs?: IncidentLog[];
  nrfGpsLogs?: NrfGpsLog[];
  serialConnected?: boolean;
  onResetDemo?: () => void;
}

interface RecapBreakdownRow {
  id: string;
  time: string;
  count: number;
  pdrValue: number;
  avgRssi: number;
  incidents: number;
  note: string;
  status: "Optimal" | "Stabil" | "Perhatian";
}

function formatZoneLabel(zone?: ZoneRiskLevel): string {
  if (zone === "RESTRICTED") return "Zona 3 (Inti Bahaya)";
  if (zone === "BUFFER") return "Zona 2 (Penyangga)";
  return "Zona 1 (Safe Trekking)";
}

const AnalyticsReport = memo(function AnalyticsReport({
  nodes = [],
  checkedOutVisitors = [],
  incidentLogs = [],
  nrfGpsLogs = [],
  serialConnected = false,
  onResetDemo,
}: AnalyticsReportProps) {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [isAllVisitorsOpen, setIsAllVisitorsOpen] = useState(false);
  const [isRecapModalOpen, setIsRecapModalOpen] = useState(false);
  const [dbNodes, setDbNodes] = useState<TrackerNode[]>([]);
  const [dbCheckedOut, setDbCheckedOut] = useState<VisitorHistoryRecord[]>([]);
  const [dbNrfLogs, setDbNrfLogs] = useState<NrfGpsLog[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 2000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const pollNrf = () => {
      fetch("/api/nrf-logs", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!cancelled && data?.ok && Array.isArray(data.logs)) {
            setDbNrfLogs(data.logs);
          }
        })
        .catch(() => {});
    };
    const interval = setInterval(pollNrf, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dashboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.ok) return;
        if (Array.isArray(data.nodes)) setDbNodes(data.nodes);
        if (Array.isArray(data.checkedOutVisitors)) setDbCheckedOut(data.checkedOutVisitors);
        if (Array.isArray(data.nrfGpsLogs)) setDbNrfLogs(data.nrfGpsLogs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onNrfLog = (e: Event) => {
      const log = (e as CustomEvent<NrfGpsLog>).detail;
      if (!log || typeof log.id !== "string") return;
      setDbNrfLogs((prev) => [log, ...prev].slice(0, 100));
    };
    window.addEventListener("smartvisitor:nrf-log", onNrfLog);
    return () => window.removeEventListener("smartvisitor:nrf-log", onNrfLog);
  }, []);

  useEffect(() => {
    if (!isAllVisitorsOpen && !isRecapModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsAllVisitorsOpen(false);
        setIsRecapModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAllVisitorsOpen, isRecapModalOpen]);

  const effectiveNodes = nodes.length > 0 ? nodes : dbNodes;
  const effectiveCheckedOut = checkedOutVisitors.length > 0 ? checkedOutVisitors : dbCheckedOut;
  const effectiveNrfLogs = nrfGpsLogs.length > 0 ? nrfGpsLogs : dbNrfLogs;

  const activeCount = effectiveNodes.length;
  const checkedOutCount = effectiveCheckedOut.length;
  const totalSessionCount = activeCount + checkedOutCount;
  const sosOrAlertCount =
    effectiveNodes.filter((n) => n.sos || n.zone === "RESTRICTED").length +
    incidentLogs.filter((l) => l.type === "danger").length;

  const totalDistanceMeters =
    effectiveNodes.reduce((sum, n) => sum + (n.distanceMeters ?? 0), 0) +
    effectiveCheckedOut.reduce((sum, v) => sum + (v.distanceMeters ?? 0), 0);

  const combinedSessions: VisitorHistoryRecord[] = useMemo(
    () =>
      [
        ...effectiveNodes.map((n) => ({
          id: `active-${n.id}`,
          name: n.visitorName,
          phone: n.phone || "0821-7788-9900",
          rfidUid: n.rfidUid,
          trackerId: n.id,
          checkIn: n.checkInTime,
          checkOut: "-",
          status: "IN_FOREST" as const,
          duration: n.isSimulating ? "Live GPS" : "Aktif",
          distanceMeters: n.distanceMeters ?? 0,
          lastZone: n.zone,
          lastLat: n.lat,
          lastLng: n.lng,
        })),
        ...effectiveCheckedOut,
      ],
    [effectiveNodes, effectiveCheckedOut]
  );

  const dailyBreakdown: RecapBreakdownRow[] = useMemo(() => {
    const buckets = [
      { id: "d-1", time: "07:00 - 10:00 WIB", minH: 0, maxH: 10, defaultNote: "Sesi Pagi" },
      { id: "d-2", time: "10:00 - 13:00 WIB", minH: 10, maxH: 13, defaultNote: "Sesi Siang" },
      { id: "d-3", time: "13:00 - 15:00 WIB", minH: 13, maxH: 15, defaultNote: "Sesi Siang - Sore" },
      { id: "d-4", time: "15:00 - 17:00 WIB", minH: 15, maxH: 24, defaultNote: "Sesi Sore" },
    ];

    const parseHour = (raw: string): number => {
      const match = raw.match(/(\d{1,2})[:.]\d{2}/);
      if (match) return Number(match[1]);
      const d = new Date(raw);
      return Number.isNaN(d.getTime()) ? 8 : d.getHours();
    };

    const nodeMap = new Map(effectiveNodes.map((n) => [n.id, n]));
    const fallbackPdr =
      effectiveNodes.length > 0
        ? Number((effectiveNodes.reduce((s, n) => s + n.pdr, 0) / effectiveNodes.length).toFixed(1))
        : 98.5;
    const fallbackRssi =
      effectiveNodes.length > 0
        ? Math.round(effectiveNodes.reduce((s, n) => s + n.rssi, 0) / effectiveNodes.length)
        : -82;

    return buckets.map((b) => {
      const matched = combinedSessions.filter((s) => {
        const h = parseHour(s.checkIn);
        return h >= b.minH && h < b.maxH;
      });
      const count = matched.length;
      const incidents = matched.filter((s) => s.lastZone === "RESTRICTED").length;

      const matchedNodes = matched
        .map((s) => nodeMap.get(s.trackerId))
        .filter((n): n is NonNullable<typeof n> => Boolean(n));

      const pdrValue =
        count === 0
          ? 0
          : matchedNodes.length > 0
          ? Number((matchedNodes.reduce((s, n) => s + n.pdr, 0) / matchedNodes.length).toFixed(1))
          : fallbackPdr;

      const avgRssi =
        count === 0
          ? 0
          : matchedNodes.length > 0
          ? Math.round(matchedNodes.reduce((s, n) => s + n.rssi, 0) / matchedNodes.length)
          : fallbackRssi;

      const status: RecapBreakdownRow["status"] =
        incidents > 0 ? "Perhatian" : count === 0 || pdrValue >= 98 ? "Optimal" : "Stabil";

      const note =
        count === 0
          ? `${b.defaultNote} — Belum ada kunjungan`
          : incidents > 0
          ? `${b.defaultNote} — ${incidents} insiden batas`
          : `${b.defaultNote} — ${count} kunjungan tercatat`;

      return {
        id: b.id,
        time: b.time,
        count,
        pdrValue,
        avgRssi,
        incidents,
        note,
        status,
      };
    });
  }, [combinedSessions, effectiveNodes]);

  const stats: Record<
    "daily" | "weekly" | "monthly",
    {
      totalVisitors: number;
      avgDuration: string;
      safetyIncidents: number;
      peakHour: string;
      zoneTraffic: { name: string; pct: number; count: string; color: string }[];
      breakdown: RecapBreakdownRow[];
    }
  > = useMemo(
    () => ({
      daily: {
        totalVisitors: 48,
        avgDuration: "3 Jam 15 Menit",
        safetyIncidents: 1,
        peakHour: "09:00 - 11:30 WIB",
        zoneTraffic: [
          { name: "Zona 1 (Safe Trekking & Edukasi)", pct: 65, count: "31 Wisatawan", color: "bg-emerald-600" },
          { name: "Zona 2 (Area Hutan Penyangga)", pct: 30, count: "14 Wisatawan", color: "bg-amber-500" },
          { name: "Zona 3 (Zona Inti Konservasi)", pct: 5, count: "3 Terdeteksi Mendekat", color: "bg-rose-500" },
        ],
        breakdown: dailyBreakdown,
      },
      weekly: {
        totalVisitors: 312,
        avgDuration: "3 Jam 45 Menit",
        safetyIncidents: 3,
        peakHour: "Sabtu & Minggu (Weekend)",
        zoneTraffic: [
          { name: "Zona 1 (Safe Trekking & Edukasi)", pct: 68, count: "212 Wisatawan", color: "bg-emerald-600" },
          { name: "Zona 2 (Area Hutan Penyangga)", pct: 28, count: "87 Wisatawan", color: "bg-amber-500" },
          { name: "Zona 3 (Zona Inti Konservasi)", pct: 4, count: "13 Pelanggaran Batas", color: "bg-rose-500" },
        ],
        breakdown: [
          { id: "w-1", time: "Senin", count: 22, pdrValue: 98.6, avgRssi: -80, incidents: 0, note: "Hari Kerja Reguler", status: "Optimal" },
          { id: "w-2", time: "Selasa", count: 21, pdrValue: 98.4, avgRssi: -82, incidents: 0, note: "Hari Kerja Reguler", status: "Optimal" },
          { id: "w-3", time: "Rabu", count: 25, pdrValue: 97.8, avgRssi: -84, incidents: 0, note: "Kunjungan Peneliti", status: "Stabil" },
          { id: "w-4", time: "Kamis", count: 34, pdrValue: 98.1, avgRssi: -83, incidents: 1, note: "Rombongan Sekolah", status: "Optimal" },
          { id: "w-5", time: "Jumat", count: 40, pdrValue: 97.6, avgRssi: -86, incidents: 0, note: "Kunjungan Edukasi", status: "Stabil" },
          { id: "w-6", time: "Sabtu", count: 89, pdrValue: 96.4, avgRssi: -92, incidents: 1, note: "Puncak Akhir Pekan", status: "Perhatian" },
          { id: "w-7", time: "Minggu", count: 81, pdrValue: 97.1, avgRssi: -88, incidents: 1, note: "Wisata Keluarga", status: "Stabil" },
        ],
      },
      monthly: {
        totalVisitors: 1240,
        avgDuration: "3 Jam 30 Menit",
        safetyIncidents: 7,
        peakHour: "Minggu ke-3 Libur Sekolah",
        zoneTraffic: [
          { name: "Zona 1 (Safe Trekking & Edukasi)", pct: 70, count: "868 Wisatawan", color: "bg-emerald-600" },
          { name: "Zona 2 (Area Hutan Penyangga)", pct: 26, count: "322 Wisatawan", color: "bg-amber-500" },
          { name: "Zona 3 (Zona Inti Konservasi)", pct: 4, count: "50 Insiden Batas", color: "bg-rose-500" },
        ],
        breakdown: [
          { id: "m-1", time: "Minggu 1 (Tgl 1-7)", count: 280, pdrValue: 98.1, avgRssi: -82, incidents: 1, note: "Awal Bulan", status: "Optimal" },
          { id: "m-2", time: "Minggu 2 (Tgl 8-14)", count: 310, pdrValue: 97.6, avgRssi: -85, incidents: 2, note: "Kunjungan Stabil", status: "Stabil" },
          { id: "m-3", time: "Minggu 3 (Tgl 15-21)", count: 380, pdrValue: 96.8, avgRssi: -90, incidents: 3, note: "Puncak Libur Sekolah", status: "Perhatian" },
          { id: "m-4", time: "Minggu 4 (Tgl 22-30)", count: 270, pdrValue: 98.4, avgRssi: -81, incidents: 1, note: "Akhir Bulan", status: "Optimal" },
        ],
      },
    }),
    [dailyBreakdown]
  );

  const currentData = stats[period];

  const recapColumns: ExcelColumnDef<RecapBreakdownRow>[] = useMemo(
    () => [
      {
        id: "time",
        header: "Rentang Waktu",
        sortValue: (r) => r.time,
        exportValue: (r) => r.time,
        render: (r) => <span className="font-medium text-slate-900 whitespace-nowrap">{r.time}</span>,
      },
      {
        id: "count",
        header: "Volume Pengunjung",
        align: "right",
        sortValue: (r) => r.count,
        exportValue: (r) => r.count,
        render: (r) => <span className="tabular-nums font-medium text-slate-800">{r.count} Wisatawan</span>,
      },
      {
        id: "pdr",
        header: "Rata-rata PDR (%)",
        align: "right",
        sortValue: (r) => r.pdrValue,
        exportValue: (r) => r.pdrValue,
        render: (r) => (
          <span className="tabular-nums font-semibold text-[#104f38]">{r.pdrValue.toFixed(1)}%</span>
        ),
      },
      {
        id: "rssi",
        header: "RSSI (dBm)",
        align: "right",
        sortValue: (r) => r.avgRssi,
        exportValue: (r) => r.avgRssi,
        render: (r) => <span className="tabular-nums font-mono text-[11px] text-slate-600">{r.avgRssi} dBm</span>,
      },
      {
        id: "incidents",
        header: "Insiden Batas",
        align: "right",
        sortValue: (r) => r.incidents,
        exportValue: (r) => r.incidents,
        render: (r) => (
          <span className={`tabular-nums font-medium ${r.incidents > 0 ? "text-rose-600" : "text-slate-500"}`}>
            {r.incidents}
          </span>
        ),
      },
      {
        id: "note",
        header: "Keterangan",
        sortValue: (r) => r.note,
        exportValue: (r) => r.note,
        render: (r) => <span className="text-slate-600">{r.note}</span>,
      },
      {
        id: "status",
        header: "Status LoRa",
        align: "center",
        sortValue: (r) => r.status,
        exportValue: (r) => r.status,
        render: (r) => (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
              r.status === "Optimal"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : r.status === "Stabil"
                ? "bg-slate-100 text-slate-700 border border-slate-200"
                : "bg-amber-50 text-amber-700 border border-amber-200"
            }`}
          >
            {r.status}
          </span>
        ),
      },
    ],
    [dailyBreakdown]
  );

  const recapFilters: ExcelFilterDef<RecapBreakdownRow>[] = useMemo(
    () => [
      {
        id: "status",
        label: "Status LoRa",
        options: [
          { value: "Optimal", label: "Optimal" },
          { value: "Stabil", label: "Stabil" },
          { value: "Perhatian", label: "Perhatian" },
        ],
        predicate: (r, val) => r.status === val,
      },
      {
        id: "pdr",
        label: "PDR",
        options: [
          { value: "HIGH", label: "PDR >= 98%" },
          { value: "LOW", label: "PDR < 98%" },
        ],
        predicate: (r, val) => (val === "HIGH" ? r.pdrValue >= 98 : r.pdrValue < 98),
      },
    ],
    [dailyBreakdown]
  );

  const visitorFilters: ExcelFilterDef<VisitorHistoryRecord>[] = useMemo(
    () => [
      {
        id: "status",
        label: "Status",
        options: [
          { value: "IN_FOREST", label: "Aktif di Peta" },
          { value: "CHECKED_OUT", label: "Check-Out" },
        ],
        predicate: (r, val) => r.status === val,
      },
      {
        id: "zone",
        label: "Zona",
        options: [
          { value: "SAFE", label: "Zona 1 (Safe)" },
          { value: "BUFFER", label: "Zona 2 (Penyangga)" },
          { value: "RESTRICTED", label: "Zona 3 (Inti Bahaya)" },
        ],
        predicate: (r, val) => (r.lastZone ?? "SAFE") === val,
      },
    ],
    [dailyBreakdown]
  );

  const visitorInlineColumns: ExcelColumnDef<VisitorHistoryRecord>[] = useMemo(
    () => [
      {
        id: "name",
        header: "Wisatawan",
        sortValue: (r) => r.name,
        exportValue: (r) => r.name,
        render: (r) => <div className="font-semibold text-slate-900">{r.name}</div>,
      },
      {
        id: "phone",
        header: "No. HP / WA",
        sortValue: (r) => r.phone,
        exportValue: (r) => r.phone,
        render: (r) => <span className="font-mono text-[11px] text-slate-600 tabular-nums">{r.phone}</span>,
      },
      {
        id: "rfid",
        header: "RFID / Unit",
        sortValue: (r) => r.rfidUid,
        exportValue: (r) => (r.trackerId ? `${r.rfidUid} (Unit 0${r.trackerId})` : r.rfidUid),
        render: (r) => (
          <div className="font-mono text-[11px] text-slate-600">
            <div>{r.rfidUid}</div>
            {r.trackerId ? (
              <div className="text-[10px] text-slate-400">Unit 0{r.trackerId}</div>
            ) : null}
          </div>
        ),
      },
      {
        id: "time",
        header: "Masuk – Keluar",
        sortValue: (r) => r.checkIn,
        exportValue: (r) => `${r.checkIn} -> ${r.checkOut}`,
        render: (r) => (
          <span className="font-mono text-[11px] text-slate-700 whitespace-nowrap">
            {r.checkIn} &rarr; {r.checkOut}
          </span>
        ),
      },
      {
        id: "distance",
        header: "Jarak GPS (m)",
        align: "right",
        sortValue: (r) => r.distanceMeters ?? 0,
        exportValue: (r) => Math.round(r.distanceMeters ?? 0),
        render: (r) => (
          <span className="tabular-nums font-mono text-[11px] text-slate-700">
            {Math.round(r.distanceMeters ?? 0)} m
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        align: "center",
        sortValue: (r) => r.status,
        exportValue: (r) => (r.status === "IN_FOREST" ? "Aktif di Peta" : "Check-Out"),
        render: (r) => (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
              r.status === "IN_FOREST"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-slate-100 text-slate-600 border border-slate-200"
            }`}
          >
            {r.status === "IN_FOREST" ? "Aktif di Peta" : "Check-Out"}
          </span>
        ),
      },
    ],
    [dailyBreakdown]
  );

  const visitorFullColumns: ExcelColumnDef<VisitorHistoryRecord>[] = useMemo(
    () => [
      {
        id: "id",
        header: "ID Sesi",
        sortValue: (r) => r.id,
        exportValue: (r) => r.id,
        render: (r) => <span className="font-mono text-[11px] text-slate-500">{r.id}</span>,
      },
      {
        id: "name",
        header: "Nama Wisatawan",
        sortValue: (r) => r.name,
        exportValue: (r) => r.name,
        render: (r) => <span className="font-semibold text-slate-900 whitespace-nowrap">{r.name}</span>,
      },
      {
        id: "phone",
        header: "No. WhatsApp / HP",
        sortValue: (r) => r.phone,
        exportValue: (r) => r.phone,
        render: (r) => <span className="font-mono text-[11px] text-slate-600 whitespace-nowrap">{r.phone}</span>,
      },
      {
        id: "rfidUid",
        header: "RFID UID",
        sortValue: (r) => r.rfidUid,
        exportValue: (r) => r.rfidUid,
        render: (r) => <span className="font-mono text-[11px] text-slate-700 whitespace-nowrap">{r.rfidUid}</span>,
      },
      {
        id: "trackerId",
        header: "Unit Tracker",
        sortValue: (r) => r.trackerId ?? 999,
        exportValue: (r) => (r.trackerId ? `Unit 0${r.trackerId}` : "Unit Dikembalikan"),
        render: (r) => (
          <span className="font-mono text-[11px] text-slate-700 whitespace-nowrap">
            {r.trackerId ? `Unit 0${r.trackerId}` : "Unit Dikembalikan"}
          </span>
        ),
      },
      {
        id: "checkIn",
        header: "Jam Masuk",
        sortValue: (r) => r.checkIn,
        exportValue: (r) => r.checkIn,
        render: (r) => <span className="font-mono text-[11px] text-slate-700 whitespace-nowrap">{r.checkIn}</span>,
      },
      {
        id: "checkOut",
        header: "Jam Keluar",
        sortValue: (r) => r.checkOut,
        exportValue: (r) => r.checkOut,
        render: (r) => <span className="font-mono text-[11px] text-slate-700 whitespace-nowrap">{r.checkOut}</span>,
      },
      {
        id: "duration",
        header: "Durasi",
        sortValue: (r) => r.duration ?? "",
        exportValue: (r) => r.duration ?? "-",
        render: (r) => <span className="text-[11px] text-slate-600 whitespace-nowrap">{r.duration ?? "-"}</span>,
      },
      {
        id: "distanceMeters",
        header: "Jarak GPS (m)",
        align: "right",
        sortValue: (r) => r.distanceMeters ?? 0,
        exportValue: (r) => Math.round(r.distanceMeters ?? 0),
        render: (r) => (
          <span className="tabular-nums font-mono text-[11px] text-slate-800 font-medium">
            {Math.round(r.distanceMeters ?? 0)}
          </span>
        ),
      },
      {
        id: "lastZone",
        header: "Zona Terakhir",
        sortValue: (r) => formatZoneLabel(r.lastZone),
        exportValue: (r) => formatZoneLabel(r.lastZone),
        render: (r) => (
          <span className="text-[11px] text-slate-700 whitespace-nowrap">{formatZoneLabel(r.lastZone)}</span>
        ),
      },
      {
        id: "status",
        header: "Status",
        align: "center",
        sortValue: (r) => r.status,
        exportValue: (r) => (r.status === "IN_FOREST" ? "Aktif di Peta" : "Check-Out"),
        render: (r) => (
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
              r.status === "IN_FOREST"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-slate-100 text-slate-600 border border-slate-200"
            }`}
          >
            {r.status === "IN_FOREST" ? "Aktif di Peta" : "Check-Out"}
          </span>
        ),
      },
    ],
    [dailyBreakdown]
  );

  const getVisitorSearchText = (item: VisitorHistoryRecord) =>
    `${item.id} ${item.name} ${item.phone} ${item.rfidUid} ${item.trackerId ? `unit 0${item.trackerId}` : "unit dikembalikan"} ${item.checkIn} ${item.checkOut} ${formatZoneLabel(item.lastZone)} ${item.status === "IN_FOREST" ? "aktif di peta" : "check-out"}`;

  return (
    <div className="space-y-6">
      {/* Page Header & Period Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">Analitik &amp; Rekap Aktivitas Pengunjung</h2>
          <p className="text-xs text-slate-500 font-normal mt-0.5">
            Laporan statistik kunjungan kawasan konservasi TNWK, sebaran zona, dan waktu jelajah wisatawan.
          </p>
        </div>

        {/* Tab Filter Periode */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center gap-1 bg-white border border-slate-200/80 p-1 rounded-xl text-xs shadow-xs">
          <button
            onClick={() => setPeriod("daily")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              period === "daily" ? "bg-slate-900 text-white font-medium shadow-xs" : "text-slate-600 hover:text-slate-900 font-normal"
            }`}
          >
            Harian
          </button>
          <button
            onClick={() => setPeriod("weekly")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              period === "weekly" ? "bg-slate-900 text-white font-medium shadow-xs" : "text-slate-600 hover:text-slate-900 font-normal"
            }`}
          >
            Mingguan
          </button>
          <button
            onClick={() => setPeriod("monthly")}
            className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              period === "monthly" ? "bg-slate-900 text-white font-medium shadow-xs" : "text-slate-600 hover:text-slate-900 font-normal"
            }`}
          >
            Bulanan
          </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Bento (Sinkron dengan LocalStorage) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-1.5">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-normal">
            <Users className="w-3.5 h-3.5 text-teal-700" />
            <span>Total Sesi Pengunjung</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
            {period === "daily" ? totalSessionCount : currentData.totalVisitors}
          </div>
          <div className="text-[11px] text-slate-400 font-normal">
            {activeCount} aktif &middot; {checkedOutCount} sudah check-out
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-1.5">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-normal">
            <Navigation className="w-3.5 h-3.5 text-teal-700" />
            <span>Total Jarak Jelajah GPS</span>
          </div>
          <div className="text-xl font-bold text-slate-900 tabular-nums tracking-tight">
            {(totalDistanceMeters / 1000).toFixed(2)} km
          </div>
          <div className="text-[11px] text-slate-400 font-normal">
            Terekam dari unit LoRa (LocalStorage)
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-1.5">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-normal">
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-700" />
            <span>Telah Check-Out Selesai</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
            {checkedOutCount}
          </div>
          <div className="text-[11px] text-slate-400 font-normal">Kartu RFID &amp; tracker dikembalikan</div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-1.5">
          <div className="flex items-center gap-1.5 text-slate-500 text-xs font-normal">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            <span>Insiden Geofence / SOS</span>
          </div>
          <div className="text-2xl font-bold text-rose-700 tabular-nums tracking-tight">
            {period === "daily" ? sosOrAlertCount : currentData.safetyIncidents}
          </div>
          <div className="text-[11px] text-slate-400 font-normal">Tercatat pada log keamanan</div>
        </div>
      </div>

      {/* Grid: Rekapitulasi Kunjungan (Kiri), Bar Chart Bulanan (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Donut Chart: Rekapitulasi Kunjungan per Rentang Waktu (Kiri) */}
        <div className="lg:col-span-6 h-full flex flex-col bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4 overflow-hidden">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight truncate">
              Rekapitulasi ({period === "daily" ? "Harian" : period === "weekly" ? "Mingguan" : "Bulanan"})
            </h3>
            <span className="text-[11px] text-slate-400 shrink-0 whitespace-nowrap">Volume</span>
          </div>

          {(() => {
            const palette = ["#104f38", "#0d9488", "#f59e0b", "#64748b", "#0284c7", "#8b5cf6", "#e11d48"];
            const items = currentData.breakdown;
            const total = items.reduce((sum, item) => sum + item.count, 0);
            const radius = 54;
            const circumference = 2 * Math.PI * radius;
            let cumulative = 0;

            return (
              <div className="flex-1 flex flex-col xl:flex-row items-center gap-4 pt-1 min-w-0">
                <div className="relative w-28 h-28 shrink-0">
                  <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                    <circle
                      cx="70"
                      cy="70"
                      r={radius}
                      fill="none"
                      stroke="#f1f5f9"
                      strokeWidth="20"
                    />
                    {total > 0 &&
                      items.map((item, idx) => {
                        if (item.count <= 0) return null;
                        const fraction = item.count / total;
                        const dash = fraction * circumference;
                        const offset = -cumulative * circumference;
                        cumulative += fraction;
                        return (
                          <circle
                            key={item.id}
                            cx="70"
                            cy="70"
                            r={radius}
                            fill="none"
                            stroke={palette[idx % palette.length]}
                            strokeWidth="20"
                            strokeDasharray={`${dash} ${circumference}`}
                            strokeDashoffset={offset}
                          />
                        );
                      })}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-lg font-bold text-slate-900 tabular-nums">{total}</span>
                    <span className="text-[9px] text-slate-500">Wisatawan</span>
                  </div>
                </div>

                <div className="w-full min-w-0 space-y-1.5">
                  {items.map((item, idx) => {
                    const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
                    return (
                      <div key={item.id} className="flex items-center justify-between text-[11px] gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: palette[idx % palette.length] }}
                          />
                          <span className="text-slate-700 truncate">{item.time}</span>
                        </div>
                        <span className="tabular-nums font-medium text-slate-900 shrink-0 whitespace-nowrap">
                          {item.count} <span className="text-slate-400 font-normal">({pct}%)</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Vertical Bar Chart: Total Kunjungan Bulan Berjalan (Kanan) */}
        <div className="lg:col-span-6 h-full flex flex-col bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
          {(() => {
            const now = new Date();
            const currentYear = now.getFullYear();
            const currentMonth = now.getMonth();
            const todayDate = now.getDate();
            const monthLabel = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(now);

            const countsByDay = new Map<number, number>();
            combinedSessions.forEach((s) => {
              const parsed = new Date(s.checkIn);
              if (!Number.isNaN(parsed.getTime())) {
                if (parsed.getFullYear() === currentYear && parsed.getMonth() === currentMonth) {
                  const d = parsed.getDate();
                  countsByDay.set(d, (countsByDay.get(d) ?? 0) + 1);
                }
              } else {
                countsByDay.set(todayDate, (countsByDay.get(todayDate) ?? 0) + 1);
              }
            });

            const days = Array.from({ length: todayDate }, (_, i) => {
              const day = i + 1;
              return { day, count: countsByDay.get(day) ?? 0 };
            });

            const totalMonth = days.reduce((sum, d) => sum + d.count, 0);
            const maxCount = Math.max(1, ...days.map((d) => d.count));

            return (
              <>
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
                    Kunjungan Bulan {monthLabel}
                  </h3>
                  <span className="text-[11px] font-medium text-[#104f38] tabular-nums">
                    Total: {totalMonth}
                  </span>
                </div>

                <div className="flex-1 flex flex-col justify-end pt-2">
                  <div className="h-36 flex items-end gap-1.5 border-b border-slate-200 pb-1.5">
                    {days.map((d) => {
                      const heightPct = d.count > 0 ? Math.max(10, Math.round((d.count / maxCount) * 100)) : 4;
                      const isToday = d.day === todayDate;
                      return (
                        <div
                          key={d.day}
                          className="flex-1 h-full flex flex-col items-center justify-end group relative"
                          title={`Tanggal ${d.day}: ${d.count} wisatawan`}
                        >
                          <div
                            className={`w-full rounded-t transition-all duration-150 ${
                              d.count > 0
                                ? isToday
                                  ? "bg-[#104f38] group-hover:bg-emerald-700"
                                  : "bg-teal-600/80 group-hover:bg-teal-700"
                                : "bg-slate-100"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums pt-1.5">
                    <span>Tgl 1</span>
                    {todayDate > 2 && <span>Tgl {Math.ceil(todayDate / 2)}</span>}
                    {todayDate > 1 && <span>Tgl {todayDate}</span>}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Tabel Excel Riwayat Sesi Pengunjung + Button Lihat Semua Pengunjung */}
      <ExcelDataTable
        title="Riwayat Sesi Pengunjung"
        rows={combinedSessions}
        getRowKey={(r) => r.id}
        columns={visitorInlineColumns}
        getSearchText={getVisitorSearchText}
        searchPlaceholder="Cari nama, no. HP, RFID, atau unit..."
        filters={visitorFilters}
        exportFilename="riwayat-sesi-pengunjung-tnwk.xlsx"
        exportSheetName="Riwayat Sesi"
        defaultPageSize={5}
        headerActions={
          <button
            type="button"
            onClick={() => setIsAllVisitorsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold transition-colors cursor-pointer"
          >
            <Table2 className="w-3.5 h-3.5" />
            Lihat Semua Pengunjung ({combinedSessions.length})
          </button>
        }
      />

      {/* Log Aktivitas & Log GPS Tracer nRF Real-Time (2 Kolom) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Kolom Kiri: Log Kejadian & Jejak Telemetry */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
              Log Kejadian &amp; Jejak Telemetry
            </h3>
            <span className="text-[11px] text-slate-400 font-mono tabular-nums">{incidentLogs.length} Log</span>
          </div>

          <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
            {incidentLogs.map((log) => (
              <div
                key={log.id}
                className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/70 space-y-1"
              >
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span
                    className={`font-semibold ${
                      log.type === "danger"
                        ? "text-rose-600"
                        : log.type === "warning"
                        ? "text-amber-600"
                        : "text-[#104f38]"
                    }`}
                  >
                    {log.type === "danger" ? "DARURAT" : log.type === "warning" ? "PERINGATAN" : "INFO"}
                  </span>
                  <span className="text-slate-400">{log.time}</span>
                </div>
                <p className="text-[11px] text-slate-700 leading-snug">{log.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Kolom Kanan: Log GPS Tracer Real dari Modul nRF */}
        {(() => {
          const latestPacketMs = effectiveNrfLogs[0]?.recordedAtMs ?? 0;
          const secondsAgo =
            latestPacketMs > 0 ? Math.max(0, Math.floor((nowMs - latestPacketMs) / 1000)) : null;
          const isNrfActive = secondsAgo !== null && secondsAgo <= 20;

          return (
            <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 gap-2">
                <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                  <h3 className="text-xs font-semibold text-slate-900 tracking-tight truncate">
                    Log GPS Tracer (nRF Real-Time)
                  </h3>
                  {isNrfActive ? (
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Terkoneksi ({secondsAgo} dtk lalu)
                    </span>
                  ) : serialConnected ? (
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      USB Terhubung
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                      Belum Terkoneksi
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                  {effectiveNrfLogs.length} Paket
                </span>
              </div>

              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {effectiveNrfLogs.length === 0 ? (
                  <div className="py-10 px-4 text-center border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
                    <p className="text-xs font-medium text-slate-700">
                      {serialConnected
                        ? "USB Gate Station terhubung — Menunggu paket dari tracer nRF24L01+..."
                        : "nRF Tracer belum terkoneksi."}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                      {serialConnected
                        ? "Nyalakan unit tracer nRF24L01+. Setiap paket GPS asli yang diterima akan langsung muncul di sini."
                        : "Klik Hubungkan USB di header atau aktifkan Gate Station MQTT + tracer nRF24L01+ untuk uji koneksi real-time."}
                    </p>
                  </div>
                ) : (
              effectiveNrfLogs.map((log) => {
                const hasFix = log.lat !== 0 || log.lng !== 0;
                return (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/70 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-[#104f38] shrink-0">
                          UNIT {String(log.trackerId).padStart(2, "0")}
                        </span>
                        {log.visitorName && (
                          <span className="text-slate-600 font-sans font-medium truncate">
                            {log.visitorName}
                          </span>
                        )}
                        <span className="text-slate-400 shrink-0">SEQ #{log.seq}</span>
                        {log.sos && (
                          <span className="font-semibold text-rose-600 shrink-0">SOS</span>
                        )}
                      </div>
                      <span className="text-slate-400 shrink-0 tabular-nums">
                        {log.recordedAt}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-700">
                      <span className="tabular-nums">
                        {hasFix
                          ? `${log.lat.toFixed(6)}, ${log.lng.toFixed(6)}`
                          : "0.000000, 0.000000 (Menunggu Fix Satelit)"}
                      </span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {log.source === "MQTT_NRF" ? "MQTT" : "USB"}
                      </span>
                    </div>
                    {log.rawPayload && (
                      <p className="text-[10px] font-mono text-slate-400 truncate">
                        {log.rawPayload}
                      </p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
          );
        })()}
      </div>

      {/* Tampilan Full-Screen Database Excel: Semua Pengunjung */}
      {isAllVisitorsOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-50 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Database Semua Pengunjung"
        >
          <div className="w-full h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
            <ExcelDataTable
              title={`Database Semua Pengunjung (${combinedSessions.length} Rekaman)`}
              subtitle="Tampilan penuh seluruh kolom sesi pengunjung bergaya Excel dengan pencarian, filter, sortir kolom, dan export .xlsx."
              rows={combinedSessions}
              getRowKey={(r) => r.id}
              columns={visitorFullColumns}
              getSearchText={getVisitorSearchText}
              searchPlaceholder="Cari ID sesi, nama, HP, RFID UID, unit, atau zona..."
              filters={visitorFilters}
              exportFilename="semua-pengunjung-tnwk.xlsx"
              exportSheetName="Semua Pengunjung"
              defaultPageSize={10}
              pageSizeOptions={[5, 10, 25, 50, 0]}
              maxBodyHeightClass="max-h-[calc(100vh-240px)]"
              headerActions={
                <button
                  type="button"
                  onClick={() => setIsAllVisitorsOpen(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Tutup
                </button>
              }
            />
          </div>
        </div>
      )}

      {/* Tampilan Full-Screen Database Excel: Laporan Rekap */}
      {isRecapModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-50 flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label="Database Laporan Rekap"
        >
          <div className="w-full h-full overflow-y-auto bg-slate-50 p-4 sm:p-6">
            <ExcelDataTable
              title={`Laporan Rekap ${period === "daily" ? "Harian" : period === "weekly" ? "Mingguan" : "Bulanan"} (${currentData.breakdown.length} Rekaman)`}
              subtitle={`Tampilan penuh rekapitulasi kunjungan & keandalan LoRa periode ${period === "daily" ? "Harian" : period === "weekly" ? "Mingguan" : "Bulanan"} dengan pencarian, filter, sortir kolom, dan export .xlsx.`}
              rows={currentData.breakdown}
              getRowKey={(r) => r.id}
              columns={recapColumns}
              getSearchText={(r) => `${r.time} ${r.note} ${r.status} ${r.count} ${r.pdrValue}`}
              searchPlaceholder="Cari rentang waktu, keterangan, atau status..."
              filters={recapFilters}
              exportFilename={`laporan-rekap-${period}-tnwk.xlsx`}
              exportSheetName={`Rekap ${period === "daily" ? "Harian" : period === "weekly" ? "Mingguan" : "Bulanan"}`}
              defaultPageSize={10}
              pageSizeOptions={[5, 10, 25, 50, 0]}
              maxBodyHeightClass="max-h-[calc(100vh-240px)]"
              headerActions={
                <button
                  type="button"
                  onClick={() => setIsRecapModalOpen(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-medium cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  Tutup
                </button>
              }
            />
          </div>
        </div>
      )}
    </div>
  );
});

export default AnalyticsReport;
