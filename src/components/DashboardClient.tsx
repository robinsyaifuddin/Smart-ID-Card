"use client";

import dynamic from "next/dynamic";
import React, { useState } from "react";
import Header from "./Header";
import SidebarNav, { ActiveTabType } from "./SidebarNav";
import TelemetryCard, { RegionLocation } from "./TelemetryCard";
import IncidentLogFeed from "./IncidentLogFeed";
import RegistrationManager from "./RegistrationManager";
import AnalyticsReport from "./AnalyticsReport";
import HardwareManager from "./HardwareManager";
import type { TrackerNode, IncidentLog } from "@/lib/types";

// Dynamic import MapViewer dengan ssr: false langsung di Client Component
// Ini 100% mencegah Leaflet di-load di Node.js SSR sehingga error 500 hilang total!
const MapViewer = dynamic(() => import("./MapViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-900 text-slate-400 font-sans">
      <div className="flex flex-col items-center gap-2">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
        <span className="text-xs">Memuat Peta GIS & Sensor LoRa...</span>
      </div>
    </div>
  ),
});

// Mock data Tracker Nodes tepat di kompleks PLG Way Kambas (sesuai Google Maps: -5.12148, 105.74117)
const INITIAL_NODES: TrackerNode[] = [
  {
    id: 1,
    label: "ID-01 (Kawasan Atraksi Gajah)",
    visitorName: "Budi Santoso",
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
  },
  {
    id: 2,
    label: "ID-02 (Tepi Danau Pemandian)",
    visitorName: "Siti Rahma",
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
  },
  {
    id: 3,
    label: "ID-03 (Batas Hutan Rimba Barat)",
    visitorName: "Andi Wijaya",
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
  },
];

const INITIAL_LOGS: IncidentLog[] = [
  {
    id: "log-1",
    time: "09:12 WIB",
    text: "Peringatan SOS diterima dari Node ID-03 (Andi Wijaya) di batas Zona Inti SRS.",
    type: "danger",
    unitId: 3,
    lat: -4.942,
    lng: 105.79,
  },
  {
    id: "log-2",
    time: "09:05 WIB",
    text: "Node ID-02 memasuki zona buffer Rawa Gajah. Telemetry LoRa stabil.",
    type: "warning",
    unitId: 2,
    lat: -4.921,
    lng: 105.783,
  },
  {
    id: "log-3",
    time: "08:15 WIB",
    text: "Node ID-01 selesai check-in di Posko Resort Way Kanan.",
    type: "info",
    unitId: 1,
    lat: -4.9285,
    lng: 105.779,
  },
];

export default function DashboardClient() {
  const [nodes, setNodes] = useState<TrackerNode[]>(INITIAL_NODES);
  const [selectedNodeId, setSelectedNodeId] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<ActiveTabType>("monitoring");
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [incidentLogs, setIncidentLogs] = useState<IncidentLog[]>(INITIAL_LOGS);
  const [targetLocation, setTargetLocation] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    timestamp?: number;
  } | null>(null);
  const [visibleLayers, setVisibleLayers] = useState({
    pemanfaatan: true,
    danau: true,
    jalan: true,
    hutan: true,
    fasilitas: true,
  });

  const handleToggleLayer = (layerKey: "pemanfaatan" | "danau" | "jalan" | "hutan" | "fasilitas") => {
    setVisibleLayers((prev) => ({
      ...prev,
      [layerKey]: !prev[layerKey],
    }));
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];

  const handleTriggerSOS = (nodeId: number) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, sos: !n.sos } : n))
    );
  };

  const handleToggleZone = (nodeId: number) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const nextZone: TrackerNode["zone"] =
          n.zone === "SAFE"
            ? "BUFFER"
            : n.zone === "BUFFER"
            ? "RESTRICTED"
            : "SAFE";
        return { ...n, zone: nextZone };
      })
    );
  };

  const handleNavigateRegion = (region: RegionLocation) => {
    setTargetLocation({
      lat: region.lat,
      lng: region.lng,
      zoom: region.zoom,
      timestamp: Date.now(),
    });
  };

  return (
    <div className="flex h-screen w-full bg-slate-100 text-slate-800 overflow-hidden font-sans">
      {/* Sidebar Navigasi */}
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setIsSidebarOpen(false);
        }}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen((prev) => !prev)}
        activeCount={nodes.length}
      />

      {/* Konten Utama */}
      <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
        <Header totalVisitors={nodes.length} onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)} />

        <main className={`flex-1 min-h-0 p-3 md:p-3.5 flex flex-col ${activeTab === "monitoring" ? "overflow-hidden" : "overflow-y-auto"}`}>
          {activeTab === "monitoring" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 h-full w-full min-h-0 flex-1 items-stretch">
              {/* Kolom Peta GIS Kiri (8 Kolom) */}
              <div className="lg:col-span-8 flex flex-col h-full min-h-0 overflow-hidden">
                <div className="flex-1 w-full h-full rounded-2xl overflow-hidden border border-slate-200/90 shadow-sm relative">
                  <MapViewer
                    nodes={nodes}
                    selectedNodeId={selectedNodeId}
                    onSelectNode={setSelectedNodeId}
                    targetLocation={targetLocation}
                    visibleLayers={visibleLayers}
                  />
                </div>
              </div>

              {/* Kolom Telemetri Kanan (4 Kolom) */}
              <div className="lg:col-span-4 flex flex-col h-full min-h-0 overflow-hidden">
                <TelemetryCard
                  node={selectedNode}
                  visibleLayers={visibleLayers}
                  onToggleLayer={handleToggleLayer}
                  onTriggerSOS={handleTriggerSOS}
                  onToggleZone={handleToggleZone}
                  onNavigateRegion={handleNavigateRegion}
                />
              </div>
            </div>
          )}

          {activeTab === "registration" && (
            <RegistrationManager
              nodes={nodes}
              onRegisterSuccess={(newNode) => {
                setNodes((prev) => [...prev, newNode]);
                setSelectedNodeId(newNode.id);
              }}
              onCheckOutSuccess={(trackerId) => {
                setNodes((prev) => prev.filter((n) => n.id !== trackerId));
              }}
            />
          )}

          {activeTab === "analytics" && (
            <AnalyticsReport totalNodes={nodes.length} />
          )}

          {activeTab === "hardware" && (
            <HardwareManager nodes={nodes} />
          )}
        </main>
      </div>
    </div>
  );
}
