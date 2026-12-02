"use client";

import dynamic from "next/dynamic";
import React, { useState, useEffect, useCallback } from "react";
import Header from "./Header";
import SidebarNav, { ActiveTabType } from "./SidebarNav";
import TelemetryCard, { RegionLocation } from "./TelemetryCard";
import IncidentLogFeed from "./IncidentLogFeed";
import RegistrationManager from "./RegistrationManager";
import AnalyticsReport from "./AnalyticsReport";
import HardwareManager from "./HardwareManager";
import type { TrackerNode, IncidentLog, VisitorHistoryRecord } from "@/lib/types";
import {
  INITIAL_NODES,
  INITIAL_CHECKED_OUT,
  INITIAL_LOGS,
  loadDemoState,
  saveDemoState,
  resetDemoState,
} from "@/lib/localStore";
import {
  MARGAHAYU_GATE_COORDS,
  SMOOTH_MARGAHAYU_ROUTE,
  haversineMeters,
} from "@/lib/margahayuRoute";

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

export default function DashboardClient() {
  const [nodes, setNodes] = useState<TrackerNode[]>(INITIAL_NODES);
  const [checkedOutVisitors, setCheckedOutVisitors] =
    useState<VisitorHistoryRecord[]>(INITIAL_CHECKED_OUT);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(1);
  const [activeTab, setActiveTab] = useState<ActiveTabType>("monitoring");
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [incidentLogs, setIncidentLogs] = useState<IncidentLog[]>(INITIAL_LOGS);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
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

  // Muat state tersimpan dari LocalStorage sekali setelah mount (aman untuk SSR/Hydration)
  useEffect(() => {
    const saved = loadDemoState();
    setNodes(saved.nodes);
    setCheckedOutVisitors(saved.checkedOutVisitors);
    setIncidentLogs(saved.incidentLogs);
    setSelectedNodeId(saved.selectedNodeId);
    setIsHydrated(true);
  }, []);

  // Simpan setiap perubahan simulasi (Check-In, pergerakan GPS, Check-Out, Log) ke LocalStorage
  useEffect(() => {
    if (!isHydrated) return;
    saveDemoState({
      nodes,
      checkedOutVisitors,
      incidentLogs,
      selectedNodeId,
    });
  }, [isHydrated, nodes, checkedOutVisitors, incidentLogs, selectedNodeId]);

  const handleToggleLayer = (layerKey: "pemanfaatan" | "danau" | "jalan" | "hutan" | "fasilitas") => {
    setVisibleLayers((prev) => ({
      ...prev,
      [layerKey]: !prev[layerKey],
    }));
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];

  const handleCheckOutVisitor = useCallback(
    (trackerId: number) => {
      const target = nodes.find((n) => n.id === trackerId);
      if (!target) return;

      const checkOutTimeStr =
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }) + " WIB";

      const historyItem: VisitorHistoryRecord = {
        id: `v-out-${Date.now()}`,
        name: target.visitorName,
        phone: target.phone || "0821-7788-9900",
        rfidUid: target.rfidUid,
        trackerId: null,
        checkIn: target.checkInTime,
        checkOut: checkOutTimeStr,
        status: "CHECKED_OUT",
        duration: target.distanceMeters
          ? `${Math.max(1, Math.round(target.distanceMeters / 65))} mnt`
          : "Selesai",
        distanceMeters: target.distanceMeters ?? 0,
        lastZone: target.zone,
        lastLat: target.lat,
        lastLng: target.lng,
      };

      const remaining = nodes.filter((n) => n.id !== trackerId);
      setNodes(remaining);
      setCheckedOutVisitors((prev) => [historyItem, ...prev]);
      if (selectedNodeId === trackerId) {
        setSelectedNodeId(remaining[0]?.id ?? null);
      }
      setIncidentLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          time: checkOutTimeStr,
          text: `Check-out selesai: ${target.visitorName} (Unit 0${target.id}) mengembalikan kartu & tracker. Jarak jelajah ${Math.round(
            target.distanceMeters ?? 0
          )} m.`,
          type: "info",
          unitId: target.id,
          lat: target.lat,
          lng: target.lng,
        },
        ...prev,
      ]);
    },
    [nodes, selectedNodeId]
  );

  const handleResetDemo = useCallback(() => {
    const fresh = resetDemoState();
    setNodes(fresh.nodes);
    setCheckedOutVisitors(fresh.checkedOutVisitors);
    setIncidentLogs(fresh.incidentLogs);
    setSelectedNodeId(fresh.selectedNodeId);
    setTargetLocation(null);
  }, []);

  const handleTriggerSOS = (nodeId: number) => {
    const target = nodes.find((n) => n.id === nodeId);
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, sos: !n.sos } : n))
    );
    if (target) {
      const timeStr =
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }) + " WIB";
      setIncidentLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          time: timeStr,
          text: !target.sos
            ? `DARURAT SOS diaktifkan oleh Unit 0${target.id} (${target.visitorName}) di koordinat ${target.lat.toFixed(5)}, ${target.lng.toFixed(5)}.`
            : `Status SOS Unit 0${target.id} (${target.visitorName}) telah di-reset oleh operator.`,
          type: !target.sos ? "danger" : "info",
          unitId: target.id,
          lat: target.lat,
          lng: target.lng,
        },
        ...prev,
      ]);
    }
  };

  const handleToggleZone = (nodeId: number) => {
    const target = nodes.find((n) => n.id === nodeId);
    let nextZoneVal: TrackerNode["zone"] = "SAFE";
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        nextZoneVal =
          n.zone === "SAFE"
            ? "BUFFER"
            : n.zone === "BUFFER"
            ? "RESTRICTED"
            : "SAFE";
        return { ...n, zone: nextZoneVal };
      })
    );
    if (target) {
      const timeStr =
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }) + " WIB";
      setIncidentLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          time: timeStr,
          text: `Simulasi zona Unit 0${target.id} (${target.visitorName}) berubah ke ${nextZoneVal}.`,
          type: nextZoneVal === "RESTRICTED" ? "danger" : nextZoneVal === "BUFFER" ? "warning" : "info",
          unitId: target.id,
          lat: target.lat,
          lng: target.lng,
        },
        ...prev,
      ]);
    }
  };

  const handleNavigateRegion = useCallback((region: RegionLocation) => {
    setTargetLocation({
      lat: region.lat,
      lng: region.lng,
      zoom: region.zoom,
      timestamp: Date.now(),
    });
  }, []);

  const handleToggleSimulate = useCallback((nodeId: number) => {
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== nodeId) return n;
        const willStart = !n.isSimulating;
        const hasRoute = typeof n.routeIndex === "number";
        if (willStart && !hasRoute) {
          return {
            ...n,
            lat: MARGAHAYU_GATE_COORDS.lat,
            lng: MARGAHAYU_GATE_COORDS.lng,
            routeIndex: 0,
            trail: [[MARGAHAYU_GATE_COORDS.lat, MARGAHAYU_GATE_COORDS.lng]],
            distanceMeters: 0,
            speedKmh: 4.3,
            zone: "SAFE",
            isSimulating: true,
          };
        }
        // Jika sudah sampai ujung rute, mulai lagi dari gerbang saat Play ditekan
        if (
          willStart &&
          typeof n.routeIndex === "number" &&
          n.routeIndex >= SMOOTH_MARGAHAYU_ROUTE.length - 1
        ) {
          return {
            ...n,
            lat: MARGAHAYU_GATE_COORDS.lat,
            lng: MARGAHAYU_GATE_COORDS.lng,
            routeIndex: 0,
            trail: [[MARGAHAYU_GATE_COORDS.lat, MARGAHAYU_GATE_COORDS.lng]],
            distanceMeters: 0,
            speedKmh: 4.3,
            zone: "SAFE",
            isSimulating: true,
          };
        }
        return {
          ...n,
          isSimulating: willStart,
          speedKmh: willStart ? 4.3 : 0,
        };
      })
    );
  }, []);

  const handleResetGate = useCallback((nodeId: number) => {
    setNodes((prev) =>
      prev.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              lat: MARGAHAYU_GATE_COORDS.lat,
              lng: MARGAHAYU_GATE_COORDS.lng,
              routeIndex: 0,
              trail: [[MARGAHAYU_GATE_COORDS.lat, MARGAHAYU_GATE_COORDS.lng]],
              distanceMeters: 0,
              speedKmh: 0,
              zone: "SAFE",
              rssi: -76,
              lastPing: "Gerbang Margahayu",
              isSimulating: false,
            }
          : n
      )
    );
  }, []);

  // Simulasi pergerakan GPS berkala menyusuri jalan dari Kantor Resort Margahayu
  const hasSimulatingNode = nodes.some((n) => n.isSimulating);
  useEffect(() => {
    if (!hasSimulatingNode) return;

    const timer = setInterval(() => {
      setNodes((prev) =>
        prev.map((n) => {
          if (!n.isSimulating) return n;
          const curIdx = n.routeIndex ?? 0;
          const nextIdx = curIdx + 1;

          if (nextIdx >= SMOOTH_MARGAHAYU_ROUTE.length) {
            return {
              ...n,
              isSimulating: false,
              speedKmh: 0,
              lastPing: "Tiba di PLG",
              zone: "SAFE",
            };
          }

          const [nextLat, nextLng] = SMOOTH_MARGAHAYU_ROUTE[nextIdx];
          const stepDist = haversineMeters(n.lat, n.lng, nextLat, nextLng);
          const totalDist = (n.distanceMeters ?? 0) + stepDist;
          const prevTrail = n.trail && n.trail.length > 0 ? n.trail : [[n.lat, n.lng] as [number, number]];
          const nextTrail: [number, number][] = [...prevTrail, [nextLat, nextLng]];

          // Update zona realistis sepanjang koridor jalur
          const nearGate = nextIdx < 24;
          const nearPlg = nextIdx >= SMOOTH_MARGAHAYU_ROUTE.length - 30;
          const nextZone: TrackerNode["zone"] = nearGate || nearPlg ? "SAFE" : "BUFFER";
          const nextRssi = nearGate ? -78 : nearPlg ? -82 : -92;

          return {
            ...n,
            lat: nextLat,
            lng: nextLng,
            routeIndex: nextIdx,
            trail: nextTrail,
            distanceMeters: totalDist,
            speedKmh: 4.3,
            zone: nextZone,
            rssi: nextRssi,
            sequenceNumber: n.sequenceNumber + 1,
            lastPing: "Live GPS",
          };
        })
      );
    }, 850);

    return () => clearInterval(timer);
  }, [hasSimulatingNode]);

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
                    onToggleSimulate={handleToggleSimulate}
                    onResetGate={handleResetGate}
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
                  onToggleSimulate={handleToggleSimulate}
                  onCheckOut={handleCheckOutVisitor}
                  onNavigateRegion={handleNavigateRegion}
                />
              </div>
            </div>
          )}

          {activeTab === "registration" && (
            <RegistrationManager
              nodes={nodes}
              checkedOutVisitors={checkedOutVisitors}
              onRegisterSuccess={(newNode) => {
                setNodes((prev) => [...prev.filter((n) => n.id !== newNode.id), newNode]);
                setSelectedNodeId(newNode.id);
                setActiveTab("monitoring");
                setTargetLocation({
                  lat: MARGAHAYU_GATE_COORDS.lat,
                  lng: MARGAHAYU_GATE_COORDS.lng,
                  zoom: MARGAHAYU_GATE_COORDS.zoom,
                  timestamp: Date.now(),
                });
                setIncidentLogs((prev) => [
                  {
                    id: `log-${Date.now()}`,
                    time: newNode.checkInTime,
                    text: `Check-in aktif: ${newNode.visitorName} (Unit 0${newNode.id}) mulai bergerak dari Gerbang Kantor Resort Margahayu.`,
                    type: "info",
                    unitId: newNode.id,
                    lat: newNode.lat,
                    lng: newNode.lng,
                  },
                  ...prev,
                ]);
              }}
              onCheckOutSuccess={handleCheckOutVisitor}
              onResetDemo={handleResetDemo}
            />
          )}

          {activeTab === "analytics" && (
            <AnalyticsReport
              nodes={nodes}
              checkedOutVisitors={checkedOutVisitors}
              incidentLogs={incidentLogs}
              onResetDemo={handleResetDemo}
            />
          )}

          {activeTab === "hardware" && (
            <HardwareManager />
          )}
        </main>
      </div>
    </div>
  );
}
