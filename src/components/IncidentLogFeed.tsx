import React, { memo } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import type { IncidentLog } from "@/lib/types";

interface IncidentLogFeedProps {
  logs: IncidentLog[];
  rawPayloadHex: string;
}

const IncidentLogFeed = memo(function IncidentLogFeed({ logs }: IncidentLogFeedProps) {
  const activities = [
    {
      id: "act-1",
      title: "Patroli Jalur & Sinkronisasi GPS",
      manager: "Polhut Hasan - Posko Resort Way Kanan",
      project: "Patroli Rutin - Terpantau Normal",
      desc: "Pemeriksaan jalur trekking dan konektivitas modul LoRa SX1262. Koordinat GPS akurat dengan deviasi di bawah 2.5 meter.",
      timestamp: "Sep 17, 2025 - 06:45 PM",
      img: "https://images.unsplash.com/photo-1516426122078-c23e76319801?w=300&auto=format&fit=crop&q=80",
    },
    {
      id: "act-2",
      title: "Pengecekan Perimeter Geofence & LoRa",
      manager: "Tim Ranger - Resort Way Kanan",
      project: "Pusat Konservasi - Aktif",
      desc: "Survey fisik batas kawasan suaka. Telemetri transmisi LoRa mesh terkonfirmasi 100% throughput paket data (PDR).",
      timestamp: "Sep 17, 2025 - 05:30 PM",
      img: "https://images.unsplash.com/photo-1504307651254-35680f356dfd?w=300&auto=format&fit=crop&q=80",
    },
  ];

  return (
    <div className="space-y-3 pt-2">
      {/* Header Title with Pagination Dots */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <span>Daily Activity Log</span>
          <span className="w-3.5 h-3.5 rounded-full border border-slate-300 text-slate-400 text-[10px] flex items-center justify-center font-normal">i</span>
        </div>
      </div>

      {/* Grid 2 Kartu Activity Log */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {activities.map((act) => (
          <div
            key={act.id}
            className="bg-slate-50/70 border border-slate-100 rounded-2xl p-4 space-y-3 shadow-2xs hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-slate-700 shadow-2xs">
                  <CheckCircle2 className="w-4 h-4 text-slate-600" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-800">{act.title}</div>
                  <div className="text-[10px] text-slate-400">{act.manager}</div>
                </div>
              </div>
              <span className="text-[10px] text-slate-600 font-medium bg-white px-2 py-0.5 rounded-md border border-slate-100 shrink-0">
                {act.project}
              </span>
            </div>

            <div className="flex gap-3 items-start">
              <p className="text-[11px] text-slate-500 leading-relaxed flex-1">
                {act.desc}
              </p>
              <div className="w-16 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-100">
                <img
                  src={act.img}
                  alt={act.title}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-100">
              {act.timestamp}
            </div>
          </div>
        ))}
      </div>

      {/* Pagination pill indicator */}
      <div className="flex justify-center items-center gap-1.5 pt-1">
        <span className="w-5 h-1.5 rounded-full bg-[#104f38]" />
        <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
        <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
      </div>
    </div>
  );
});

export default IncidentLogFeed;
