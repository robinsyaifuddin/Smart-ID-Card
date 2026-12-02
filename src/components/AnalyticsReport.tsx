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
import type { TrackerNode, VisitorHistoryRecord, IncidentLog, ZoneRiskLevel } from "@/lib/types";
import ExcelDataTable, { type ExcelColumnDef, type ExcelFilterDef } from "@/components/ExcelDataTable";

interface AnalyticsReportProps {
  nodes?: TrackerNode[];
  checkedOutVisitors?: VisitorHistoryRecord[];
  incidentLogs?: IncidentLog[];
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
  onResetDemo,
}: AnalyticsReportProps) {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [isAllVisitorsOpen, setIsAllVisitorsOpen] = useState(false);

  useEffect(() => {
    if (!isAllVisitorsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsAllVisitorsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAllVisitorsOpen]);

  const activeCount = nodes.length;
  const checkedOutCount = checkedOutVisitors.length;
  const totalSessionCount = activeCount + checkedOutCount;
  const sosOrAlertCount =
    nodes.filter((n) => n.sos || n.zone === "RESTRICTED").length +
    incidentLogs.filter((l) => l.type === "danger").length;

  const totalDistanceMeters =
    nodes.reduce((sum, n) => sum + (n.distanceMeters ?? 0), 0) +
    checkedOutVisitors.reduce((sum, v) => sum + (v.distanceMeters ?? 0), 0);

  const combinedSessions: VisitorHistoryRecord[] = useMemo(
    () =>
      [
        ...nodes.map((n) => ({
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
        ...checkedOutVisitors,
      ].sort((a, b) => b.checkIn.localeCompare(a.checkIn)),
    [nodes, checkedOutVisitors]
  );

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
        breakdown: [
          { id: "d-1", time: "07:00 - 08:00 WIB", count: 6, pdrValue: 99.4, avgRssi: -78, incidents: 0, note: "Pembukaan Gerbang Pagi", status: "Optimal" },
          { id: "d-2", time: "08:00 - 09:00 WIB", count: 8, pdrValue: 98.8, avgRssi: -81, incidents: 0, note: "Trekking Pagi Jalur Gajah", status: "Optimal" },
          { id: "d-3", time: "09:00 - 10:00 WIB", count: 12, pdrValue: 97.9, avgRssi: -85, incidents: 1, note: "Puncak Kunjungan Pagi", status: "Stabil" },
          { id: "d-4", time: "10:00 - 11:00 WIB", count: 10, pdrValue: 97.2, avgRssi: -87, incidents: 0, note: "Rombongan Edukasi", status: "Stabil" },
          { id: "d-5", time: "11:00 - 13:00 WIB", count: 8, pdrValue: 99.0, avgRssi: -80, incidents: 0, note: "Istirahat Posko Margahayu", status: "Optimal" },
          { id: "d-6", time: "13:00 - 15:00 WIB", count: 4, pdrValue: 95.8, avgRssi: -96, incidents: 1, note: "Trekking Sore & Cuaca Mendung", status: "Perhatian" },
        ],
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
    []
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
    []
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
    []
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
    []
  );

  const visitorInlineColumns: ExcelColumnDef<VisitorHistoryRecord>[] = useMemo(
    () => [
      {
        id: "name",
        header: "Wisatawan",
        sortValue: (r) => r.name,
        exportValue: (r) => r.name,
        render: (r) => (
          <div>
            <div className="font-semibold text-slate-900">{r.name}</div>
            <div className="text-[10px] text-slate-400 font-mono">{r.phone}</div>
          </div>
        ),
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
        exportValue: (r) => `${r.rfidUid} (${r.trackerId ? `Unit 0${r.trackerId}` : "Unit Dikembalikan"})`,
        render: (r) => (
          <div className="font-mono text-[11px] text-slate-600">
            <div>{r.rfidUid}</div>
            <div className="text-[10px] text-slate-400">
              {r.trackerId ? `Unit 0${r.trackerId}` : "Unit Dikembalikan"}
            </div>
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
    []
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
    []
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

        {/* Tab Filter Periode & Reset LocalStorage */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 shadow-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo
            </button>
          )}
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

      {/* Grid: Sebaran Zona (Kiri) & Log Kejadian (Kanan) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sebaran Zona */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-teal-700" />
              <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
                Sebaran Zona Wisata Terbanyak Dikunjungi
              </h3>
            </div>
            <span className="text-[11px] text-slate-400">Persentase</span>
          </div>

          <div className="space-y-4 pt-1">
            {currentData.zoneTraffic.map((zone, idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-normal text-slate-700">{zone.name}</span>
                  <span className="tabular-nums text-slate-900 font-medium">{zone.count} ({zone.pct}%)</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${zone.color}`} style={{ width: `${zone.pct}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 text-[11px] text-slate-500 border border-slate-200/70 leading-relaxed font-normal">
            *Zona 1 mendominasi kunjungan karena merupakan jalur edukasi gajah resmi keluarga. Pengunjung Zona 2 diwajibkan didampingi polisi hutan/ranger posko.
          </div>
        </div>

        {/* Log Aktivitas & Kejadian Real-Time */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
              Log Kejadian &amp; Jejak Telemetry
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">{incidentLogs.length} Log</span>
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
      </div>

      {/* Tabel Excel Laporan Rekap */}
      <ExcelDataTable
        title="Rekapitulasi Kunjungan & Keandalan LoRa (Laporan Rekap)"
        subtitle={`Data rekap periode ${period === "daily" ? "Harian" : period === "weekly" ? "Mingguan" : "Bulanan"} dalam format tabel database bergaya Excel.`}
        rows={currentData.breakdown}
        getRowKey={(r) => r.id}
        columns={recapColumns}
        getSearchText={(r) => `${r.time} ${r.note} ${r.status} ${r.count} ${r.pdrValue}`}
        searchPlaceholder="Cari rentang waktu, keterangan, atau status..."
        filters={recapFilters}
        exportFilename={`laporan-rekap-${period}-tnwk.xlsx`}
        exportSheetName={`Rekap ${period === "daily" ? "Harian" : period === "weekly" ? "Mingguan" : "Bulanan"}`}
        defaultPageSize={5}
        headerActions={
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-medium">
            Laporan Rekap
          </span>
        }
      />

      {/* Tabel Excel Riwayat Sesi Pengunjung + Button Lihat Semua Pengunjung */}
      <ExcelDataTable
        title="Riwayat Sesi Pengunjung (Check-In → GPS → Check-Out)"
        subtitle="Data tersimpan otomatis di LocalStorage browser selama simulasi demo."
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

      {/* Modal Database Excel: Semua Pengunjung */}
      {isAllVisitorsOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setIsAllVisitorsOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Database Semua Pengunjung"
        >
          <div
            className="w-full max-w-6xl max-h-[92vh] overflow-y-auto rounded-2xl bg-slate-50 p-2 sm:p-3 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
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
              maxBodyHeightClass="max-h-[56vh]"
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
    </div>
  );
});

export default AnalyticsReport;
