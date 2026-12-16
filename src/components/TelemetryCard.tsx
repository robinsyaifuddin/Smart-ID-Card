import React, { memo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, ChevronDown, Radio, ShieldAlert, SlidersHorizontal, MapPin, User, Layers, Phone, Mail, Play, Pause, LogOut, Volume2, Eye, X } from "lucide-react";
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
  nodes?: TrackerNode[];
  checkedOutCount?: number;
  onSelectNode?: (id: number) => void;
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
  nodes = [],
  checkedOutCount = 0,
  onSelectNode,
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

  useEffect(() => {
    if (node?.sos) {
      setSosAlertOpen(true);
      void triggerTrackerBuzzer(node.id, 1);
      window.dispatchEvent(
        new CustomEvent("smartvisitor:buzzer", { detail: "BEEP:SOS_ON" })
      );
    } else {
      setSosAlertOpen(false);
    }
  }, [node?.id, node?.sos]);
  const [detailNode, setDetailNode] = useState<TrackerNode | null>(null);

  const handleGo = () => {
    const region = TNWK_REGIONS.find((r) => r.id === selectedRegionId);
    if (region && onNavigateRegion) {
      onNavigateRegion(region);
    }
  };

  const triggerTrackerBuzzer = async (trackerId: number, cmd: 0 | 1) => {
    // Kirim lewat USB Serial (Gate Station) jika sedang terhubung
    window.dispatchEvent(
      new CustomEvent("smartvisitor:buzzer", { detail: `CMD:${trackerId},${cmd}` })
    );
    // Fallback kirim lewat MQTT jika pakai mode Wi-Fi/MQTT
    try {
      await fetch("/api/buzzer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackerId, cmd }),
      });
    } catch {
      // abaikan jika MQTT tidak aktif
    }
  };

  return (
    <div className="flex flex-col h-full gap-2.5 overflow-hidden">
      {/* 1. Ringkasan KPI Mini Sejajar */}
      <div className="grid grid-cols-3 gap-2 shrink-0">
        <div className="bg-white border border-slate-200/90 rounded-xl px-2 py-2 shadow-sm flex flex-col items-center justify-center text-center">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-500 flex items-center justify-center text-[11px] font-bold text-slate-900 tabular-nums">
            {String(nodes.length).padStart(2, "0")}
          </div>
          <span className="mt-1 text-[10px] font-semibold text-slate-700 leading-tight">
            Di Kawasan
          </span>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-xl px-2 py-2 shadow-sm flex flex-col items-center justify-center text-center">
          <div className="w-8 h-8 rounded-full border-2 border-blue-500 flex items-center justify-center text-[11px] font-bold text-slate-900 tabular-nums">
            {String(checkedOutCount).padStart(2, "0")}
          </div>
          <span className="mt-1 text-[10px] font-semibold text-slate-700 leading-tight">
            Telah Keluar
          </span>
        </div>
        <div className="bg-white border border-slate-200/90 rounded-xl px-2 py-2 shadow-sm flex flex-col items-center justify-center text-center">
          <div className="w-8 h-8 rounded-full border-2 border-slate-400 flex items-center justify-center text-[11px] font-bold text-slate-900 tabular-nums">
            {String(Math.max(0, 8 - nodes.length)).padStart(2, "0")}
          </div>
          <span className="mt-1 text-[10px] font-semibold text-slate-700 leading-tight">
            Unit Tersedia
          </span>
        </div>
      </div>

      {/* 2. Tabel Wisatawan Aktif (Nama, Unit, Tombol Mata) */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-3 shadow-sm flex-1 min-h-0 flex flex-col">
        <div className="flex items-center justify-between mb-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-[#104f38]" />
            <span className="text-xs font-bold text-slate-900 tracking-tight">
              Wisatawan Aktif
            </span>
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {nodes.length} Terlacak
          </span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto border border-slate-100 rounded-xl">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-white text-slate-500 sticky top-0 z-10 border-b border-slate-100">
              <tr>
                <th className="py-1.5 px-2.5 font-semibold">Nama</th>
                <th className="py-1.5 px-2 font-semibold">Unit</th>
                <th className="py-1.5 px-2.5 font-semibold text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {nodes.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-4 text-center text-slate-400">
                    Belum ada wisatawan aktif.
                  </td>
                </tr>
              ) : (
                nodes.map((n) => (
                  <tr
                    key={n.id}
                    onClick={() => onSelectNode?.(n.id)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/60"
                  >
                    <td className="py-1.5 px-2.5 font-semibold text-slate-800 truncate max-w-[140px]">
                      {n.visitorName}
                    </td>
                    <td className="py-1.5 px-2 text-slate-600 tabular-nums whitespace-nowrap">
                      Unit {String(n.id).padStart(2, "0")}
                    </td>
                    <td className="py-1.5 px-2.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDetailNode(n);
                          }}
                          title="Lihat Detail Pengunjung"
                          className="inline-flex items-center justify-center p-1 rounded-lg text-slate-500 hover:text-[#104f38] hover:bg-emerald-50 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectNode?.(n.id);
                            onNavigateRegion?.({
                              id: `track-node-${n.id}`,
                              name: `${n.visitorName} (Unit 0${n.id})`,
                              lat: n.lat,
                              lng: n.lng,
                              zoom: 18,
                            });
                          }}
                          title="Zoom ke Lokasi Pengunjung"
                          className="w-6 h-6 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 flex items-center justify-center text-emerald-700 transition-colors shrink-0 cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                        </button>
                        {onCheckOut && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onCheckOut(n.id);
                            }}
                            title="Check-Out Pengunjung"
                            className="w-6 h-6 rounded-full bg-rose-50 hover:bg-rose-100 border border-rose-200/80 flex items-center justify-center text-rose-600 transition-colors shrink-0 cursor-pointer"
                          >
                            <LogOut className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detail Lengkap Pengunjung */}
      {detailNode &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
            onClick={() => setDetailNode(null)}
          >
            <div
              className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-[#104f38]" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Detail Pengunjung
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailNode(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Nama</span>
                  <span className="font-semibold text-slate-900">{detailNode.visitorName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">No. HP</span>
                  <span className="font-medium text-slate-800 tabular-nums">{detailNode.phone || "-"}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">RFID</span>
                  <span className="font-semibold text-slate-800 tabular-nums">{detailNode.rfidUid}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">No. Unit</span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    Unit {String(detailNode.id).padStart(2, "0")}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Jam Masuk</span>
                  <span className="font-medium text-slate-800 tabular-nums">{detailNode.checkInTime}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Status GPS</span>
                  <span
                    className={`font-semibold ${
                      detailNode.isSimulating ? "text-emerald-700" : "text-slate-700"
                    }`}
                  >
                    {detailNode.isSimulating ? "Live GPS" : "Aktif"}
                  </span>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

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
                    Darurat • Butuh Bantuan
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  Sinyal Bantuan Aktif — Pengunjung Mengalami Kendala
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Pengunjung meminta bantuan terkait kendala yang dialami di lapangan melalui tombol SOS pada unit tracker. Segera hubungi atau kirim tim patroli ke koordinat berikut.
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
                  void triggerTrackerBuzzer(node.id, 0);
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
                  void triggerTrackerBuzzer(node.id, 1);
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
