import React, { useState, useMemo, memo } from "react";
import {
  UserPlus,
  CreditCard,
  Clock,
  CheckCircle2,
  ArrowRight,
  UserCheck,
  Users,
  CheckCircle,
  RotateCcw,
  LogOut,
  ShieldAlert,
  BatteryCharging,
  Radio,
  Filter,
  Check,
  Sparkles,
  Navigation
} from "lucide-react";
import type { TrackerNode, VisitorHistoryRecord } from "@/lib/types";
import { MARGAHAYU_GATE_COORDS } from "@/lib/margahayuRoute";
import ExcelDataTable, { type ExcelColumnDef, type ExcelFilterDef } from "@/components/ExcelDataTable";

interface RegistrationManagerProps {
  nodes?: TrackerNode[];
  checkedOutVisitors?: VisitorHistoryRecord[];
  onRegisterSuccess?: (newNode: TrackerNode) => void;
  onCheckOutSuccess?: (trackerId: number) => void;
  onResetDemo?: () => void;
}

const RegistrationManager = memo(function RegistrationManager({
  nodes = [],
  checkedOutVisitors = [],
  onRegisterSuccess,
  onCheckOutSuccess,
  onResetDemo,
}: RegistrationManagerProps) {

  // Mode Gate Form: "checkin" or "checkout"
  const [gateMode, setGateMode] = useState<"checkin" | "checkout">("checkin");

  // Form Check-In State
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formRfid, setFormRfid] = useState("3F:5B:82:D1");
  const [autoStartGpsSim, setAutoStartGpsSim] = useState(true);

  // Quick Check-Out Tap State
  const [checkoutScanUid, setCheckoutScanUid] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Sinkronkan pengunjung aktif langsung dari nodes agar konsisten antar tab
  const activeVisitors: VisitorHistoryRecord[] = useMemo(
    () =>
      nodes.map((n) => ({
        id: `node-${n.id}`,
        name: n.visitorName,
        phone: n.phone || "0821-7788-9900",
        rfidUid: n.rfidUid,
        trackerId: n.id,
        checkIn: n.checkInTime,
        checkOut: "-",
        status: "IN_FOREST",
        duration: n.isSimulating ? "Live GPS" : "Aktif",
        distanceMeters: n.distanceMeters,
        lastZone: n.zone,
      })),
    [nodes]
  );

  // Available Tracker Units (Unit yang tidak sedang dipakai aktif)
  const activeTrackerIds = useMemo(
    () => new Set(activeVisitors.map((v) => v.trackerId).filter(Boolean)),
    [activeVisitors]
  );

  const availableTrackers = useMemo(() => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8];
    return all.filter((id) => !activeTrackerIds.has(id));
  }, [activeTrackerIds]);

  const [formTracker, setFormTracker] = useState(() => String(availableTrackers[0] ?? 4));
  const effectiveTracker = availableTrackers.includes(Number(formTracker))
    ? formTracker
    : String(availableTrackers[0] ?? "");

  const activeTableColumns: ExcelColumnDef<VisitorHistoryRecord>[] = useMemo(
    () => [
      {
        id: "name",
        header: "Wisatawan",
        sortValue: (v) => v.name,
        exportValue: (v) => v.name,
        render: (v) => (
          <div>
            <div className="font-semibold text-slate-900">{v.name}</div>
            <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">{v.phone}</div>
          </div>
        ),
      },
      {
        id: "phone",
        header: "No. HP",
        sortValue: (v) => v.phone,
        exportValue: (v) => v.phone,
        render: (v) => <span className="tabular-nums text-[11px] text-slate-600">{v.phone}</span>,
      },
      {
        id: "rfid",
        header: "RFID UID",
        sortValue: (v) => v.rfidUid,
        exportValue: (v) => v.rfidUid,
        render: (v) => <span className="tabular-nums font-mono text-[11px] text-slate-600">{v.rfidUid}</span>,
      },
      {
        id: "tracker",
        header: "Unit",
        sortValue: (v) => v.trackerId ?? 999,
        exportValue: (v) => (v.trackerId ? `Unit 0${v.trackerId}` : "-"),
        render: (v) =>
          v.trackerId ? (
            <span className="tabular-nums text-slate-700 font-medium whitespace-nowrap">
              Unit 0{v.trackerId}
            </span>
          ) : (
            <span className="text-slate-400">-</span>
          ),
      },
      {
        id: "checkIn",
        header: "Jam Masuk",
        sortValue: (v) => v.checkIn,
        exportValue: (v) => v.checkIn,
        render: (v) => <span className="text-slate-600 text-xs tabular-nums whitespace-nowrap">{v.checkIn}</span>,
      },
      {
        id: "duration",
        header: "Status GPS",
        sortValue: (v) => v.duration || "Aktif",
        exportValue: (v) => v.duration || "Aktif",
        render: (v) => (
          <span className="text-xs tabular-nums text-slate-500 whitespace-nowrap">
            {v.duration || "Aktif"}
          </span>
        ),
      },
      {
        id: "action",
        header: "Aksi Gerbang",
        align: "right",
        excludeFromExport: true,
        exportValue: () => "",
        render: (v) => (
          <button
            type="button"
            onClick={() => handleExecuteCheckOut(v.id, v.name, v.trackerId)}
            className="inline-flex items-center gap-1.5 text-[11px] font-medium py-1 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
            title="Selesaikan Check-Out dan lepas unit tracker"
          >
            <LogOut className="w-3 h-3 text-slate-500" />
            Check-Out
          </button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onCheckOutSuccess]
  );

  const activeTableFilters: ExcelFilterDef<VisitorHistoryRecord>[] = useMemo(
    () => [
      {
        id: "zone",
        label: "Zona",
        options: [
          { value: "SAFE", label: "Zona 1 (Safe)" },
          { value: "BUFFER", label: "Zona 2 (Penyangga)" },
          { value: "RESTRICTED", label: "Zona 3 (Bahaya)" },
        ],
        predicate: (v, val) => (v.lastZone ?? "SAFE") === val,
      },
      {
        id: "gps",
        label: "GPS",
        options: [
          { value: "Live GPS", label: "Live GPS" },
          { value: "Aktif", label: "Standby" },
        ],
        predicate: (v, val) => (v.duration ?? "Aktif") === val,
      },
    ],
    []
  );

  const handleRegisterCheckIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !effectiveTracker) return;

    const tId = Number(effectiveTracker);
    const checkInTimeStr =
      new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB";

    // Sinkronisasi ke Modul Peta GIS: titik awal tepat di Gerbang Kantor Resort Margahayu
    if (onRegisterSuccess) {
      const newNode: TrackerNode = {
        id: tId,
        label: `ID-0${tId} (${formName})`,
        visitorName: formName,
        phone: formPhone || "0812-0000-0000",
        rfidUid: formRfid,
        hardwareMac: `00:1A:2B:3C:4D:${tId > 9 ? tId : `0${tId}`}`,
        checkInTime: checkInTimeStr,
        lat: MARGAHAYU_GATE_COORDS.lat,
        lng: MARGAHAYU_GATE_COORDS.lng,
        batteryPct: 96,
        batteryMv: 4120,
        rssi: -76,
        snr: 10.5,
        pdr: 99.8,
        sos: false,
        zone: "SAFE",
        lastPing: "Gerbang Margahayu",
        sequenceNumber: 1,
        rawPayloadHex: `0${tId}03A84B0F2A`,
        isSimulating: autoStartGpsSim,
        routeIndex: 0,
        trail: [[MARGAHAYU_GATE_COORDS.lat, MARGAHAYU_GATE_COORDS.lng]],
        distanceMeters: 0,
        speedKmh: autoStartGpsSim ? 4.2 : 0,
      };
      onRegisterSuccess(newNode);
    }

    setSuccessMsg(
      `CHECK-IN AKTIF: Smart Card [${formRfid}] diserahkan ke ${formName}. Unit Tracker 0${tId} aktif di Gerbang Kantor Resort Margahayu.`
    );
    setFormName("");
    setFormPhone("");
    const hex = ["A", "B", "C", "D", "E", "F", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
    const r1 = hex[Math.floor(Math.random() * hex.length)] + hex[Math.floor(Math.random() * hex.length)];
    const r2 = hex[Math.floor(Math.random() * hex.length)] + hex[Math.floor(Math.random() * hex.length)];
    setFormRfid(`${r1}:${r2}:3C:89`);
    const nextAvail = availableTrackers.find((id) => id !== tId);
    if (nextAvail) setFormTracker(String(nextAvail));
    setTimeout(() => setSuccessMsg(""), 6000);
  };

  const handleExecuteCheckOut = (_id: string, name: string, trackerId: number | null) => {
    // Sinkronisasi ke Modul Peta GIS & LocalStorage: pindahkan ke riwayat check-out & hentikan GPS tracker
    if (trackerId && onCheckOutSuccess) {
      onCheckOutSuccess(trackerId);
    }

    setSuccessMsg(
      `CHECK-OUT SELESAI: Smart Card & Unit Tracker ${
        trackerId ? `0${trackerId}` : ""
      } dari ${name} telah diterima kembali dan tersimpan di riwayat lokal.`
    );
    setCheckoutScanUid("");
    setTimeout(() => setSuccessMsg(""), 6000);
  };

  const handleScanQuickCheckOut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutScanUid.trim()) return;

    const matched = activeVisitors.find(
      (v) =>
        v.rfidUid.toLowerCase() === checkoutScanUid.trim().toLowerCase() ||
        (v.trackerId && `0${v.trackerId}` === checkoutScanUid.trim())
    );

    if (matched) {
      handleExecuteCheckOut(matched.id, matched.name, matched.trackerId);
    } else {
      setSuccessMsg(`Data dengan UID/Tracker "${checkoutScanUid}" tidak ditemukan di daftar aktif.`);
      setTimeout(() => setSuccessMsg(""), 5000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            Gerbang Operasional &amp; Kontrol RFID (Check-In &amp; Check-Out)
          </h2>
          <p className="text-xs text-slate-500 font-normal mt-0.5">
            Posko registrasi masuk, penautan unit Smart Tracker LoRa, dan validasi pengembalian unit saat keluar gerbang.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            LocalStorage &amp; RFID Siaga
          </span>
          {onResetDemo && (
            <button
              type="button"
              onClick={() => {
                onResetDemo();
                setSuccessMsg("Data simulasi LocalStorage berhasil direset ke kondisi awal.");
                setTimeout(() => setSuccessMsg(""), 4000);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Demo
            </button>
          )}
        </div>
      </div>

      {/* TOP ROW: 3 Operational Focus KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Wisatawan Aktif di Kawasan */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Sedang di Dalam Kawasan</span>
            <Users className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {activeVisitors.length < 10 ? `0${activeVisitors.length}` : activeVisitors.length}
            <span className="text-xs font-normal text-slate-500 ml-1.5">Orang</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 border-t border-slate-100">
            <span>Batas Maksimum Kuota</span>
            <span className="text-slate-700 font-medium tabular-nums">150 Pax</span>
          </div>
        </div>

        {/* Wisatawan Sudah Check-Out Hari Ini */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Telah Keluar / Selesai</span>
            <CheckCircle className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {checkedOutVisitors.length < 10 ? `0${checkedOutVisitors.length}` : checkedOutVisitors.length}
            <span className="text-xs font-normal text-slate-500 ml-1.5">Wisatawan</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 border-t border-slate-100">
            <span>Check-Out Shift Hari Ini</span>
            <span className="text-emerald-700 font-semibold">Lengkap 100%</span>
          </div>
        </div>

        {/* Unit Tracker Standby */}
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Sisa Unit Tracker Siap Pakai</span>
            <RotateCcw className="w-4 h-4 text-[#104f38]" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">
            {String(availableTrackers.length).padStart(2, "0")}
            <span className="text-xs font-normal text-slate-500 ml-1.5">Unit Tersedia</span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 border-t border-slate-100">
            <span>Status Baterai Rata-rata</span>
            <span className="text-emerald-700 font-semibold tabular-nums">94% Siap</span>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-white border border-emerald-300 text-xs text-slate-800 flex items-center gap-2.5 shadow-sm transition-all animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{successMsg}</span>
        </div>
      )}

      {/* MAIN DUAL-ACTION GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PANEL KIRI (5 Kolom): Form Gerbang Masuk & Keluar Berbasis Tab */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          {/* TAB PILIHAN MODE: CHECK-IN VS CHECK-OUT */}
          <div className="p-1 bg-slate-100 rounded-xl grid grid-cols-2 gap-1 text-xs">
            <button
              type="button"
              onClick={() => setGateMode("checkin")}
              className={`py-2 px-3 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                gateMode === "checkin"
                  ? "bg-white text-slate-900 shadow-2xs font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 text-slate-700" />
              Check-In (Masuk)
            </button>
            <button
              type="button"
              onClick={() => setGateMode("checkout")}
              className={`py-2 px-3 rounded-lg font-medium flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                gateMode === "checkout"
                  ? "bg-white text-slate-900 shadow-2xs font-semibold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LogOut className="w-3.5 h-3.5 text-slate-700" />
              Tap Check-Out (Keluar)
            </button>
          </div>

          {/* MODE 1: FORM CHECK-IN */}
          {gateMode === "checkin" && (
            <form onSubmit={handleRegisterCheckIn} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1.5">
                    Nama Lengkap Pemegang Card <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="cth. Hendra Gunawan"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-slate-50/50 text-slate-800 text-xs transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 font-medium mb-1.5">
                    No. WhatsApp / Telepon <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="cth. 0812-3456-7890"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-slate-50/50 text-slate-800 tabular-nums text-xs transition-colors"
                  />
                </div>
              </div>

              {/* RFID Scanner Section */}
              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2">
                <div className="flex items-center justify-between text-slate-700">
                  <span className="font-semibold flex items-center gap-1.5 text-xs text-slate-900">
                    <CreditCard className="w-3.5 h-3.5 text-slate-600" />
                    Pindai Kartu RFID Tiket
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">
                    RC522 Terhubung
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formRfid}
                    onChange={(e) => setFormRfid(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 tabular-nums text-xs text-slate-800 font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setFormRfid("5C:8D:19:A4")}
                    className="btn-secondary text-[11px] py-1.5 px-2.5 shrink-0"
                  >
                    Simulasi Tap
                  </button>
                </div>
              </div>

              {/* Tracker Allocation */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-slate-600 font-medium text-xs">
                    Alokasi Unit Smart Tracker LoRa
                  </label>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {availableTrackers.length} Unit Siap Pakai
                  </span>
                </div>
                <select
                  value={effectiveTracker}
                  onChange={(e) => setFormTracker(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-slate-50/50 text-slate-800 text-xs transition-colors"
                >
                  {availableTrackers.map((num) => (
                    <option key={num} value={num}>
                      Unit 0{num} (Baterai 9{num}% &bull; Siap Pakai)
                    </option>
                  ))}
                  {availableTrackers.length === 0 && (
                    <option value="" disabled>
                      Semua unit tracker sedang aktif di kawasan
                    </option>
                  )}
                </select>
              </div>

              {/* Opsi Demo Gerbang Awal Margahayu & Simulasi Pergerakan GPS */}
              <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/70 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoStartGpsSim}
                  onChange={(e) => setAutoStartGpsSim(e.target.checked)}
                  className="mt-0.5 rounded text-[#104f38] focus:ring-0 cursor-pointer"
                />
                <div className="text-[11px] leading-snug">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <Navigation className="w-3 h-3 text-[#104f38]" />
                    Buka Peta Gerbang Kantor Resort Margahayu &amp; Simulasi GPS
                  </div>
                  <div className="text-slate-500 mt-0.5">
                    Titik awal di -5.125790, 105.718452 lalu bergerak menyusuri jalur GPS.
                  </div>
                </div>
              </label>

              <button
                type="submit"
                disabled={availableTrackers.length === 0}
                className="btn-primary w-full py-2.5 text-xs shadow-xs justify-center font-medium mt-1 cursor-pointer disabled:opacity-50"
              >
                <UserCheck className="w-4 h-4" />
                Konfirmasi Masuk &amp; Tampilkan di Peta
              </button>
            </form>
          )}

          {/* MODE 2: TAP EXPRESS CHECK-OUT */}
          {gateMode === "checkout" && (
            <div className="space-y-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 text-center">
                <div className="w-10 h-10 rounded-full border border-slate-200 bg-slate-50 text-slate-700 flex items-center justify-center mx-auto shadow-2xs">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-900 text-xs">
                    Sentuhkan Kartu RFID / Tag di Scanner Keluar
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Sistem otomatis mencocokkan data pengunjung aktif dan membebaskan unit tracker.
                  </p>
                </div>

                <form onSubmit={handleScanQuickCheckOut} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={checkoutScanUid}
                    onChange={(e) => setCheckoutScanUid(e.target.value)}
                    placeholder="UID RFID (cth: 4A:9C:12:F0) atau Unit 01"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 tabular-nums text-xs text-slate-800 focus:outline-none focus:border-slate-400 focus:ring-1 focus:ring-slate-400"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-2xs transition-all shrink-0 cursor-pointer"
                  >
                    Proses
                  </button>
                </form>
              </div>

              {/* Quick Preset Buttons for Simulation */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] text-slate-400 font-medium block">
                  Simulasi Tap Cepat Pengunjung Aktif:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {activeVisitors.slice(0, 2).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setCheckoutScanUid(v.rfidUid);
                        handleExecuteCheckOut(v.id, v.name, v.trackerId);
                      }}
                      className="p-2 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-left transition-colors flex items-center justify-between cursor-pointer"
                    >
                      <div className="truncate pr-1">
                        <div className="font-medium text-slate-800 text-[11px] truncate">{v.name}</div>
                        <div className="text-[10px] text-slate-400 tabular-nums">{v.rfidUid}</div>
                      </div>
                      <LogOut className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* PANEL KANAN (7 Kolom): Tabel Pengunjung Aktif di Dalam Kawasan */}
        <div className="lg:col-span-7">
          <ExcelDataTable
            title={
              <span className="flex items-center gap-2">
                <span>Wisatawan Aktif di Dalam Kawasan</span>
                <span className="text-xs text-slate-500 font-normal">
                  ({activeVisitors.length} Terlacak)
                </span>
              </span>
            }
            subtitle="Daftar rombongan yang saat ini masih memegang tracker dan belum check-out."
            rows={activeVisitors}
            getRowKey={(v) => v.id}
            columns={activeTableColumns}
            getSearchText={(v) =>
              `${v.name} ${v.phone} ${v.rfidUid} ${v.trackerId ? `unit 0${v.trackerId} unit ${v.trackerId}` : ""} ${v.checkIn} ${v.duration ?? ""}`
            }
            searchPlaceholder="Cari nama, HP, RFID, atau unit..."
            filters={activeTableFilters}
            exportFilename="wisatawan-aktif-tnwk.xlsx"
            exportSheetName="Wisatawan Aktif"
            defaultPageSize={5}
            emptyMessage="Tidak ada pengunjung aktif yang cocok dengan pencarian."
          />
        </div>
      </div>
    </div>
  );
});

export default RegistrationManager;
