import React, { useState, memo } from "react";
import { Users, Clock, AlertTriangle, MapPin, TrendingUp, RotateCcw, CheckCircle2, Navigation } from "lucide-react";
import type { TrackerNode, VisitorHistoryRecord, IncidentLog } from "@/lib/types";

interface AnalyticsReportProps {
  nodes?: TrackerNode[];
  checkedOutVisitors?: VisitorHistoryRecord[];
  incidentLogs?: IncidentLog[];
  onResetDemo?: () => void;
}

const AnalyticsReport = memo(function AnalyticsReport({
  nodes = [],
  checkedOutVisitors = [],
  incidentLogs = [],
  onResetDemo,
}: AnalyticsReportProps) {
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");

  const activeCount = nodes.length;
  const checkedOutCount = checkedOutVisitors.length;
  const totalSessionCount = activeCount + checkedOutCount;
  const sosOrAlertCount =
    nodes.filter((n) => n.sos || n.zone === "RESTRICTED").length +
    incidentLogs.filter((l) => l.type === "danger").length;

  const totalDistanceMeters =
    nodes.reduce((sum, n) => sum + (n.distanceMeters ?? 0), 0) +
    checkedOutVisitors.reduce((sum, v) => sum + (v.distanceMeters ?? 0), 0);

  const combinedSessions: VisitorHistoryRecord[] = [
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
  ];

  const stats = {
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
        { time: "07:00 - 09:00", count: 14, pdr: "98.8%", note: "Trekking Pagi" },
        { time: "09:00 - 11:00", count: 22, pdr: "97.5%", note: "Puncak Kunjungan" },
        { time: "11:00 - 13:00", count: 8, pdr: "99.0%", note: "Istirahat Posko" },
        { time: "13:00 - 15:00", count: 4, pdr: "96.2%", note: "Trekking Sore" },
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
        { time: "Senin - Rabu", count: 68, pdr: "98.2%", note: "Hari Kerja" },
        { time: "Kamis - Jumat", count: 74, pdr: "97.9%", note: "Kunjungan Edukasi" },
        { time: "Sabtu", count: 89, pdr: "96.4%", note: "Puncak Akhir Pekan" },
        { time: "Minggu", count: 81, pdr: "97.1%", note: "Wisata Keluarga" },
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
        { time: "Minggu 1", count: 280, pdr: "98.1%", note: "Awal Bulan" },
        { time: "Minggu 2", count: 310, pdr: "97.6%", note: "Stabil" },
        { time: "Minggu 3", count: 380, pdr: "96.8%", note: "Puncak Libur" },
        { time: "Minggu 4", count: 270, pdr: "98.4%", note: "Akhir Bulan" },
      ],
    },
  };

  const currentData = stats[period];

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

      {/* Grid: Sebaran Zona (Kiri) & Rincian Periode (Kanan) */}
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

        {/* Tabel Rincian Waktu & Packet Quality */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
              Rekapitulasi Kunjungan &amp; Keandalan LoRa
            </h3>
            <span className="text-[11px] text-slate-500 font-medium">Laporan Rekap</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 text-slate-400 font-sans text-xs">
                  <th className="pb-2.5 font-medium">Rentang Waktu</th>
                  <th className="pb-2.5 font-medium">Volume Pengunjung</th>
                  <th className="pb-2.5 font-medium">Rata-rata PDR LoRa</th>
                  <th className="pb-2.5 font-medium">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentData.breakdown.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 font-medium text-slate-800">{row.time}</td>
                    <td className="py-3 tabular-nums text-slate-700">{row.count} Wisatawan</td>
                    <td className="py-3 tabular-nums text-teal-700 font-medium">{row.pdr}</td>
                    <td className="py-3 text-slate-500 font-normal">{row.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Riwayat Sesi Check-In, Monitoring GPS & Check-Out (LocalStorage) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
                Riwayat Sesi Pengunjung (Check-In &rarr; GPS &rarr; Check-Out)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Data tersimpan otomatis di LocalStorage browser selama simulasi demo.
              </p>
            </div>
            <span className="text-[11px] font-mono text-emerald-700 font-semibold">
              {combinedSessions.length} Rekaman
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200/80 text-slate-400 font-sans text-xs">
                  <th className="pb-2.5 font-medium">Wisatawan</th>
                  <th className="pb-2.5 font-medium">RFID / Unit</th>
                  <th className="pb-2.5 font-medium">Masuk &ndash; Keluar</th>
                  <th className="pb-2.5 font-medium">Jarak GPS</th>
                  <th className="pb-2.5 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {combinedSessions.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-2.5">
                      <div className="font-semibold text-slate-900">{item.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{item.phone}</div>
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-600">
                      <div>{item.rfidUid}</div>
                      <div className="text-[10px] text-slate-400">
                        {item.trackerId ? `Unit 0${item.trackerId}` : "Unit Dikembalikan"}
                      </div>
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-700">
                      {item.checkIn} &rarr; {item.checkOut}
                    </td>
                    <td className="py-2.5 tabular-nums font-mono text-[11px] text-slate-700">
                      {Math.round(item.distanceMeters ?? 0)} m
                    </td>
                    <td className="py-2.5 text-right">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          item.status === "IN_FOREST"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {item.status === "IN_FOREST" ? "Aktif di Peta" : "Check-Out"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Log Aktivitas & Kejadian Real-Time */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
              Log Kejadian &amp; Jejak Telemetry
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">{incidentLogs.length} Log</span>
          </div>

          <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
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
    </div>
  );
});

export default AnalyticsReport;
