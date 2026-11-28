import React, { memo, useState } from "react";
import { AlertCircle, ChevronDown, Radio, ShieldAlert, SlidersHorizontal, MapPin, User, Layers, Phone, Mail } from "lucide-react";
import type { TrackerNode } from "@/lib/types";

export interface RegionLocation {
  id: string;
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const TNWK_REGIONS: RegionLocation[] = [
  { id: "plg-center", name: "Pusat Latihan Gajah (PLG Way Kambas)", lat: -5.12148, lng: 105.74117, zoom: 17 },
  { id: "plg-atraksi", name: "Arena Interaksi Gajah & Panggung Edukasi", lat: -5.1205, lng: 105.7425, zoom: 18 },
  { id: "plg-danau", name: "Danau Alami & Pemandian Gajah", lat: -5.1228, lng: 105.7415, zoom: 18 },
  { id: "plg-hutan", name: "Batas Hutan Konservasi Barat", lat: -5.1215, lng: 105.7360, zoom: 17 },
];

interface TelemetryCardProps {
  node: TrackerNode;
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
  onNavigateRegion?: (region: RegionLocation) => void;
}

const TelemetryCard = memo(function TelemetryCard({
  node,
  visibleLayers = { pemanfaatan: true, danau: true, jalan: true, hutan: true, fasilitas: true },
  onToggleLayer,
  onTriggerSOS,
  onToggleZone,
  onNavigateRegion,
}: TelemetryCardProps) {
  const [selectedRegionId, setSelectedRegionId] = useState<string>("plg-center");

  const handleGo = () => {
    const region = TNWK_REGIONS.find((r) => r.id === selectedRegionId);
    if (region && onNavigateRegion) {
      onNavigateRegion(region);
    }
  };

  return (
    <div className="flex flex-col justify-between h-full gap-2.5 overflow-hidden">
      {/* 1. Kontak Resor & Wisatawan */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 md:p-3.5 shadow-sm space-y-1.5 shrink-0">
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <User className="w-3.5 h-3.5 text-[#104f38]" />
            <span className="text-xs font-bold text-slate-900 tracking-tight">Kontak Resor &amp; Wisatawan</span>
          </div>
          <span className="text-[11px] font-mono font-medium text-slate-600">
            Unit 0{node.id}
          </span>
        </div>

        <div className="space-y-0.5">
          <div className="text-sm font-bold text-slate-900 leading-tight">
            {node.visitorName}
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-700 pt-0.5">
            <span className="flex items-center gap-1.5"><Phone className="w-3 h-3 text-[#104f38]" /> 0821-7788-9900</span>
            <span className="flex items-center gap-1.5"><Mail className="w-3 h-3 text-[#104f38]" /> ranger@waykambas.net</span>
          </div>
        </div>
      </div>

      {/* 2. Status Telemetri & Keamanan */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 md:p-3.5 shadow-sm space-y-2 shrink-0">
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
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
              <span className="font-mono text-slate-800 font-bold">{node.rfidUid}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Baterai:</span>
              <span className="font-bold text-slate-800">{node.batteryPct}% ({node.batteryMv}mV)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">PDR:</span>
              <span className="font-bold text-[#104f38]">{node.pdr}%</span>
            </div>
          </div>
        </div>

        <div className="pt-1 flex items-center gap-2">
          <button
            onClick={() => onTriggerSOS(node.id)}
            className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer ${
              node.sos
                ? "bg-rose-600 text-white hover:bg-rose-700"
                : "bg-white hover:bg-slate-50 text-slate-700 border border-slate-200"
            }`}
          >
            {node.sos ? "Reset Emergency SOS" : "Tandai Selesai"}
          </button>
          <button
            onClick={() => onToggleZone(node.id)}
            className="flex-1 py-1.5 bg-[#104f38] hover:bg-[#0d3f2d] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
          >
            Simulasi Zona
          </button>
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

        {/* 2-Column Checkbox Grid */}
        <div className="grid grid-cols-2 gap-2 text-[11px] font-medium text-slate-700 flex-1 content-center">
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
          <label className="flex items-center gap-2 cursor-pointer select-none hover:text-slate-950 col-span-2">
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
    </div>
  );
});

export default TelemetryCard;
