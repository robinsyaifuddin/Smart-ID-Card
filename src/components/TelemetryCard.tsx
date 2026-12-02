import React, { memo, useState } from "react";
import { AlertCircle, ChevronDown, Radio, ShieldAlert, SlidersHorizontal, MapPin, User, Layers, Phone, Mail, Play, Pause, LogOut } from "lucide-react";
import type { TrackerNode } from "@/lib/types";
import { MARGAHAYU_GATE_COORDS } from "@/lib/margahayuRoute";

export interface RegionLocation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const TNWK_REGIONS: RegionLocation[] = [
  { id: "margahayu-gate", name: "Kantor Resort Margahayu (Gerbang Awal)", lat: MARGAHAYU_GATE_COORDS.lat, lng: MARGAHAYU_GATE_COORDS.lng, zoom: 18 },
  { id: "plg-center", name: "Pusat Latihan Gajah (PLG Way Kambas)", lat: -5.12148, lng: 105.74117, zoom: 17 },
  { id: "plg-atraksi", name: "Arena Interaksi Gajah & Panggung Edukasi", lat: -5.1205, lng: 105.7425, zoom: 18 },
  { id: "plg-danau", name: "Danau Alami & Pemandian Gajah", lat: -5.1228, lng: 105.7415, zoom: 18 },
  { id: "plg-hutan", name: "Batas Hutan Konservasi Barat", lat: -5.1215, lng: 105.7360, zoom: 17 },
];

interface TelemetryCardProps {
  node?: TrackerNode;
  visibleLayers?: {
    pemanfaatan: boolean;
    danau: boolean;
    jalan: boolean;
    hutan: boolean;
    fasilitas: boolean;
  };
  onToggleLayer?: (layerKey: "pemanfaatan" | "danau" | "jalan" | "hutan" | "fasilitas") => void;
  onTriggerSOS: (id: number) => void;
  onToggleZone: (id: number) => void;
  onToggleSimulate?: (id: number) => void;
  onCheckOut?: (id: number) => void;
  onNavigateRegion?: (region: RegionLocation) => void;
}

const TelemetryCard = memo(function TelemetryCard({
  node,
  visibleLayers = { pemanfaatan: true, danau: true, jalan: true, hutan: true, fasilitas: true },
  onToggleLayer,
  onTriggerSOS,
  onToggleZone,
  onToggleSimulate,
  onCheckOut,
  onNavigateRegion,
}: TelemetryCardProps) {
  const [selectedRegionId, setSelectedRegionId] = useState<string>("margahayu-gate");
  const [sosAlertOpen, setSosAlertOpen] = useState(false);

  const handleGo = () => {
    const region = TNWK_REGIONS.find((r) => r.id === selectedRegionId);
    if (region && onNavigateRegion) {
      onNavigateRegion(region);
    }
  };

  if (!node) {
    return (
      <div className="flex flex-col h-full gap-2.5 overflow-hidden">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm space-y-2 text-center">
          <div className="text-xs font-bold text-slate-900">Semua Pengunjung Sudah Check-Out</div>
          <p className="text-[11px] text-slate-500">
            Silakan buka menu Registrasi &amp; RFID untuk melakukan demo Check-In pengunjung baru di Gerbang Margahayu.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-2.5 overflow-hidden">
      {/* 1 & 2. Kontak Resor & Wisatawan + Status Telemetri & Keamanan (1 Shape Bersatu) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 md:p-3.5 shadow-sm space-y-2.5 shrink-0">
        {/* Kontak Resor & Wisatawan */}
        <div className="space-y-1.5 pb-2.5 border-b border-slate-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-[#104f38]" />
              <span className="text-xs font-bold text-slate-900 tracking-tight">Kontak Resor &amp; Wisatawan</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] tabular-nums font-medium text-slate-600">
                Unit 0{node.id}
              </span>
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-sm font-bold text-slate-900 leading-tight">
              {node.visitorName}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-700 pt-0.5">
              <span className="flex items-center gap-1.5"><Phone className="w-3 h-3 text-[#104f38]" /> {node.phone || "0821-7788-9900"}</span>
            </div>
          </div>
        </div>

        {/* Status Telemetri & Keamanan */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-[#104f38]" />
              <span className="text-xs font-bold text-slate-900 tracking-tight">Status Telemetri &amp; Keamanan</span>
            </div>
            <span className={`text-[11px] font-medium ${node.zone === "RESTRICTED" ? "text-rose-600" : "text-emerald-700"}`}>
              &bull; {node.zone === "RESTRICTED" ? "Perimeter Alert" : "Aman"}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-800">
              {node.zone === "RESTRICTED"
                ? "Pelanggaran Perimeter: Berada di Zona Inti"
                : "Dalam Batas Jalur Trekking Resmi"}
            </div>
            <div className="text-[11px] text-slate-600 space-y-1 pt-0.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">RFID:</span>
                <span className="tabular-nums text-slate-800 font-bold">{node.rfidUid}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">GPS Koordinat:</span>
                <span className="font-bold text-slate-800 tabular-nums">
                  {node.lat.toFixed(5)}, {node.lng.toFixed(5)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Baterai:</span>
                <span className="font-bold text-slate-800">{node.batteryPct}% ({node.batteryMv}mV)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">PDR / RSSI:</span>
                <span className="font-bold text-[#104f38]">{node.pdr}% &middot; {node.rssi} dBm</span>
              </div>
            </div>
          </div>

          <div className="pt-1 flex items-center gap-1.5">
            {onToggleSimulate && (
              <button
                onClick={() => onToggleSimulate(node.id)}
                className={`flex-1 py-1.5 px-2 text-[11px] font-bold rounded-xl transition-all shadow-xs cursor-pointer inline-flex items-center justify-center gap-1 ${
                  node.isSimulating
                    ? "bg-amber-500 hover:bg-amber-600 text-white"
                    : "bg-emerald-700 hover:bg-emerald-800 text-white"
                }`}
              >
                {node.isSimulating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {node.isSimulating ? "Jeda GPS" : "Simulasi GPS"}
              </button>
            )}
            <button
              onClick={() => {
                const nextSos = !node.sos;
                onTriggerSOS(node.id);
                window.dispatchEvent(
                  new CustomEvent("smartvisitor:buzzer", {
                    detail: nextSos ? "BEEP:SOS_ON" : "BEEP:SOS_OFF",
                  })
                );
                setSosAlertOpen(nextSos);
              }}
              className={`flex-1 py-1.5 px-2 text-[11px] font-bold rounded-xl transition-all shadow-xs cursor-pointer ${
                node.sos
                  ? "bg-rose-600 text-white hover:bg-rose-700"
                  : "bg-white hover:bg-slate-50 text-slate-700 border border-slate-200"
              }`}
            >
              {node.sos ? "Reset SOS" : "Simulasi SOS"}
            </button>
            <button
              onClick={() => onToggleZone(node.id)}
              className="flex-1 py-1.5 px-2 bg-[#104f38] hover:bg-[#0d3f2d] text-white text-[11px] font-bold rounded-xl transition-all shadow-xs cursor-pointer"
            >
              Simulasi Zona
            </button>
          </div>
        </div>
      </div>

      {/* 3. Dropdown Lokasi Wilayah & Layer Fasilitas/Zonasi (1 Shape Rapi Bersatu) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 md:p-3.5 shadow-sm space-y-2.5 flex-1 flex flex-col justify-between min-h-0">
        {/* Dropdown Pilihan Wilayah & Tombol Go */}
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100 shrink-0">
          <div className="relative flex-1 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-1.5 shadow-2xs flex items-center">
            <MapPin className="w-3.5 h-3.5 text-[#104f38] mr-2 shrink-0" />
            <select
              value={selectedRegionId}
              onChange={(e) => setSelectedRegionId(e.target.value)}
              className="w-full text-xs font-semibold text-slate-700 bg-transparent focus:outline-none appearance-none cursor-pointer pr-4"
            >
              {TNWK_REGIONS.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
          </div>
          <button
            type="button"
            onClick={handleGo}
            className="bg-[#104f38] hover:bg-[#0d3f2d] text-white text-xs font-bold px-3.5 py-1.5 rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer"
          >
            Go
          </button>
        </div>

        {/* Header Layer Checklist */}
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-[#104f38]" />
            <span className="text-xs font-bold text-slate-900 tracking-tight">Layer Fasilitas &amp; Zonasi PLG</span>
          </div>
          <span className="text-[10px] text-emerald-800 font-semibold">&bull; Active</span>
        </div>

        {/* 1-Column Checkbox List (Ke Bawah) */}
        <div className="flex flex-col gap-2 text-[11px] font-medium text-slate-700 flex-1 content-center">
          <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-950">
            <input
              type="checkbox"
              checked={visibleLayers.pemanfaatan}
              onChange={() => onToggleLayer && onToggleLayer("pemanfaatan")}
              className="rounded text-[#104f38] focus:ring-0 cursor-pointer"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#16a34a]"></span>
            <span>Arena Wisata Gajah</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-950">
            <input
              type="checkbox"
              checked={visibleLayers.danau}
              onChange={() => onToggleLayer && onToggleLayer("danau")}
              className="rounded text-[#104f38] focus:ring-0 cursor-pointer"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600"></span>
            <span>Danau Pemandian</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-950">
            <input
              type="checkbox"
              checked={visibleLayers.jalan}
              onChange={() => onToggleLayer && onToggleLayer("jalan")}
              className="rounded text-[#104f38] focus:ring-0 cursor-pointer"
            />
            <span className="w-2.5 h-1 rounded-sm bg-slate-400"></span>
            <span>Jalan &amp; Jalur Trek</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-950">
            <input
              type="checkbox"
              checked={visibleLayers.hutan}
              onChange={() => onToggleLayer && onToggleLayer("hutan")}
              className="rounded text-[#104f38] focus:ring-0 cursor-pointer"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#15803d]"></span>
            <span>Hutan Lindung Barat</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-950">
            <input
              type="checkbox"
              checked={visibleLayers.fasilitas}
              onChange={() => onToggleLayer && onToggleLayer("fasilitas")}
              className="rounded text-[#104f38] focus:ring-0 cursor-pointer"
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[#dc2626]"></span>
            <span>Shelter &amp; Gedung Informasi (Atap Merah)</span>
          </label>
        </div>
      </div>

      {/* Pop-up Darurat SOS & Perimeter Alert */}
      {sosAlertOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border-2 border-rose-500 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5 text-rose-600 animate-pulse" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
                    Darurat • Perimeter Alert
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  Sinyal SOS / Pelanggaran Zona Hutan Terdalam
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Pengunjung menekan tombol darurat SOS pada unit tracker atau terdeteksi memasuki area hutan terdalam di luar jalur aman. Segera hubungi atau kirim tim patroli ke koordinat berikut.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-rose-50/60 border border-rose-200 p-3.5 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Wisatawan</span>
                <span className="font-semibold text-slate-900">{node.visitorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Unit Tracker</span>
                <span className="font-semibold text-rose-700">Unit 0{node.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kontak HP</span>
                <span className="tabular-nums text-slate-800">{node.phone || "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Koordinat GPS</span>
                <span className="font-mono text-slate-800">
                  {node.lat.toFixed(5)}, {node.lng.toFixed(5)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSosAlertOpen(false);
                  if (node.sos) {
                    onTriggerSOS(node.id);
                  }
                  window.dispatchEvent(
                    new CustomEvent("smartvisitor:buzzer", { detail: "BEEP:SOS_OFF" })
                  );
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-[0.98] text-white text-xs font-semibold cursor-pointer transition-all"
              >
                Matikan Alarm
              </button>
              <button
                type="button"
                onClick={() => {
                  setSosAlertOpen(false);
                  if (onNavigateRegion) {
                    onNavigateRegion({
                      id: `sos-node-${node.id}`,
                      name: `${node.visitorName} (Unit 0${node.id})`,
                      lat: node.lat,
                      lng: node.lng,
                      zoom: 18,
                    });
                  }
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white text-xs font-semibold cursor-pointer transition-all flex items-center justify-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Lihat Lokasi</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default TelemetryCard;
