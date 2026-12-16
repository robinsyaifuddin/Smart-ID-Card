"use client";

import dynamic from "next/dynamic";
import React, { useState, useEffect, useCallback, useRef } from "react";
import Header from "./Header";
import SidebarNav, { ActiveTabType } from "./SidebarNav";
import TelemetryCard, { RegionLocation } from "./TelemetryCard";
import IncidentLogFeed from "./IncidentLogFeed";
import RegistrationManager from "./RegistrationManager";
import AnalyticsReport from "./AnalyticsReport";
import HardwareManager from "./HardwareManager";
import type { TrackerNode, IncidentLog, VisitorHistoryRecord, NrfGpsLog } from "@/lib/types";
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
  const [serialConnected, setSerialConnected] = useState(false);
  const [serialStatus, setSerialStatus] = useState("RDM6300 Belum Terhubung");
  const [isRegistrationModalOpen, setIsRegistrationModalOpen] = useState(false);
  const serialActionsRef = useRef<{ connect: () => void; disconnect: () => void } | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTabType>("monitoring");
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [incidentLogs, setIncidentLogs] = useState<IncidentLog[]>(INITIAL_LOGS);
  const [nrfGpsLogs, setNrfGpsLogs] = useState<NrfGpsLog[]>([]);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const nodesRef = useRef<TrackerNode[]>(INITIAL_NODES);

  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  const postJson = useCallback(async (url: string, payload?: unknown) => {
    try {
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload !== undefined ? JSON.stringify(payload) : undefined,
      });
    } catch {
      // Tetap responsif jika server DB lokal sedang berhenti
    }
  }, []);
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

  // Muat state awal dari MySQL (XAMPP smartvisitor), fallback ke LocalStorage jika DB mati
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/dashboard", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            ok?: boolean;
            nodes?: TrackerNode[];
            checkedOutVisitors?: VisitorHistoryRecord[];
            incidentLogs?: IncidentLog[];
            nrfGpsLogs?: NrfGpsLog[];
          };
          if (active && data.ok && Array.isArray(data.nodes)) {
            setNodes(data.nodes);
            setCheckedOutVisitors(data.checkedOutVisitors ?? []);
            setIncidentLogs(data.incidentLogs ?? []);
            setNrfGpsLogs(data.nrfGpsLogs ?? []);
            setSelectedNodeId(data.nodes[0]?.id ?? null);
            setIsHydrated(true);
            return;
          }
        }
      } catch {
        // Fallback ke LocalStorage
      }
      if (!active) return;
      const saved = loadDemoState();
      setNodes(saved.nodes);
      setCheckedOutVisitors(saved.checkedOutVisitors);
      setIncidentLogs(saved.incidentLogs);
      setSelectedNodeId(saved.selectedNodeId);
      setIsHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Terima update telemetri GPS live dari Web Serial (RegistrationManager)
  useEffect(() => {
    const onTelemetry = (e: Event) => {
      const updated = (e as CustomEvent<TrackerNode>).detail;
      if (!updated || typeof updated.id !== "number") return;
      setNodes((prev) => {
        const existing = prev.find((n) => n.id === updated.id);
        if (existing && !existing.sos && updated.sos) {
          const sosLog: IncidentLog = {
            id: `sos-${updated.id}-${Date.now()}`,
            time: updated.lastPing || new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
            text: `SOS DARURAT dari ${updated.visitorName} (Unit 0${updated.id}) via tombol fisik!`,
            type: "danger",
            unitId: updated.id,
            lat: updated.lat,
            lng: updated.lng,
          };
          setIncidentLogs((logs) => [sosLog, ...logs]);
        }
        return prev.map((n) => (n.id === updated.id ? { ...n, ...updated } : n));
      });
    };
    window.addEventListener("smartvisitor:telemetry", onTelemetry);
    const onNrfLog = (e: Event) => {
      const log = (e as CustomEvent<NrfGpsLog>).detail;
      if (!log || typeof log.id !== "string") return;
      setNrfGpsLogs((prev) => [log, ...prev].slice(0, 100));
    };
    window.addEventListener("smartvisitor:nrf-log", onNrfLog);
    return () => {
      window.removeEventListener("smartvisitor:telemetry", onTelemetry);
      window.removeEventListener("smartvisitor:nrf-log", onNrfLog);
    };
  }, []);

  // Sinkronkan log GPS nRF dari /api/nrf-logs secara real-time ke state nodes (MapViewer) & nrfGpsLogs
  useEffect(() => {
    if (!isHydrated) return;
    let cancelled = false;
    const syncNrfLogsToMap = async () => {
      try {
        const res = await fetch("/api/nrf-logs", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { ok?: boolean; logs?: NrfGpsLog[] };
        if (!data?.ok || !Array.isArray(data.logs) || cancelled) return;

        setNrfGpsLogs((prev) => {
          const dbLogs = data.logs!;
          const dbIds = new Set(dbLogs.map((l) => l.id));
          const pendingLocal = prev.filter((l) => !dbIds.has(l.id));
          return [...pendingLocal, ...dbLogs].slice(0, 100);
        });

        // Ambil paket terbaru per trackerId yang memiliki koordinat valid
        const latestByTracker = new Map<number, NrfGpsLog>();
        for (const log of data.logs) {
          if (!latestByTracker.has(log.trackerId) && (log.lat !== 0 || log.lng !== 0)) {
            latestByTracker.set(log.trackerId, log);
          }
        }

        if (latestByTracker.size === 0) return;

        setNodes((prev) =>
          prev.map((node) => {
            const latest = latestByTracker.get(node.id);
            if (!latest) return node;
            if (
              node.lat === latest.lat &&
              node.lng === latest.lng &&
              node.sos === latest.sos &&
              node.sequenceNumber === latest.seq
            ) {
              return node;
            }
            const existingTrail = Array.isArray(node.trail) ? node.trail : [];
            const lastPt = existingTrail[existingTrail.length - 1];
            const moved = !lastPt || lastPt[0] !== latest.lat || lastPt[1] !== latest.lng;
            const isInitialDummyPoint =
              existingTrail.length === 1 &&
              (node.distanceMeters ?? 0) === 0 &&
              Math.abs(lastPt[0] - MARGAHAYU_GATE_COORDS.lat) < 0.0001 &&
              Math.abs(lastPt[1] - MARGAHAYU_GATE_COORDS.lng) < 0.0001 &&
              haversineMeters(lastPt[0], lastPt[1], latest.lat, latest.lng) > 500;
            const stepDist =
              moved && lastPt && !isInitialDummyPoint
                ? haversineMeters(lastPt[0], lastPt[1], latest.lat, latest.lng)
                : 0;
            const nextDistance =
              (node.distanceMeters ?? 0) + (stepDist >= 0.5 ? stepDist : 0);
            const nextTrail: [number, number][] = isInitialDummyPoint
              ? [[latest.lat, latest.lng]]
              : moved
              ? [...existingTrail, [latest.lat, latest.lng] as [number, number]].slice(-120)
              : existingTrail;
            return {
              ...node,
              lat: latest.lat,
              lng: latest.lng,
              sos: node.sos || latest.sos,
              sequenceNumber: latest.seq || node.sequenceNumber,
              lastPing: latest.recordedAt || node.lastPing,
              trail: nextTrail,
              distanceMeters: nextDistance,
            };
          })
        );
      } catch {
        // Abaikan error polling sementara
      }
    };

    void syncNrfLogsToMap();
    const interval = setInterval(syncNrfLogsToMap, 2500);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isHydrated]);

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

      const parseMinutes = (label?: string): number | null => {
        if (!label) return null;
        const m = label.match(/(\d{1,2})[.:](\d{2})/);
        if (!m) return null;
        return Number(m[1]) * 60 + Number(m[2]);
      };
      const inMin = parseMinutes(target.checkInTime);
      const outMin = parseMinutes(checkOutTimeStr);
      let durationLabel = "< 1 mnt";
      if (inMin !== null && outMin !== null) {
        let diff = outMin - inMin;
        if (diff < 0) diff += 24 * 60; // lewat tengah malam
        if (diff === 0) {
          durationLabel = "< 1 mnt";
        } else if (diff >= 60) {
          const hrs = Math.floor(diff / 60);
          const mins = diff % 60;
          durationLabel = mins > 0 ? `${hrs} jam ${mins} mnt` : `${hrs} jam`;
        } else {
          durationLabel = `${diff} mnt`;
        }
      }

      const historyItem: VisitorHistoryRecord = {
        id: `v-out-${Date.now()}`,
        name: target.visitorName,
        phone: target.phone || "0821-7788-9900",
        rfidUid: target.rfidUid,
        trackerId: null,
        checkIn: target.checkInTime,
        checkOut: checkOutTimeStr,
        status: "CHECKED_OUT",
        duration: durationLabel,
        distanceMeters: target.distanceMeters ?? 0,
        lastZone: target.zone,
        lastLat: target.lat,
        lastLng: target.lng,
      };

      const logItem: IncidentLog = {
        id: `log-${Date.now()}`,
        time: checkOutTimeStr,
        text: `Check-out selesai: ${target.visitorName} (Unit 0${target.id}) mengembalikan kartu & tracker. Jarak jelajah ${Math.round(
          target.distanceMeters ?? 0
        )} m.`,
        type: "info",
        unitId: target.id,
        lat: target.lat,
        lng: target.lng,
      };

      const remaining = nodes.filter((n) => n.id !== trackerId);
      setNodes(remaining);
      setCheckedOutVisitors((prev) => [historyItem, ...prev]);
      if (selectedNodeId === trackerId) {
        setSelectedNodeId(remaining[0]?.id ?? null);
      }
      setIncidentLogs((prev) => [logItem, ...prev]);
      void postJson("/api/visitors/checkout", {
        trackerId,
        historyItem,
        log: logItem,
      });
    },
    [nodes, selectedNodeId, postJson]
  );

  const handleResetDemo = useCallback(async () => {
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (res.ok) {
        const fresh = (await res.json()) as {
          ok?: boolean;
          nodes?: TrackerNode[];
          checkedOutVisitors?: VisitorHistoryRecord[];
          incidentLogs?: IncidentLog[];
          nrfGpsLogs?: NrfGpsLog[];
        };
        if (fresh.ok && Array.isArray(fresh.nodes)) {
          setNodes(fresh.nodes);
          setCheckedOutVisitors(fresh.checkedOutVisitors ?? []);
          setIncidentLogs(fresh.incidentLogs ?? []);
          setNrfGpsLogs(fresh.nrfGpsLogs ?? []);
          setSelectedNodeId(fresh.nodes[0]?.id ?? null);
          setTargetLocation(null);
          return;
        }
      }
    } catch {
      // Fallback ke LocalStorage
    }
    const fresh = resetDemoState();
    setNodes(fresh.nodes);
    setCheckedOutVisitors(fresh.checkedOutVisitors);
    setIncidentLogs(fresh.incidentLogs);
    setNrfGpsLogs([]);
    setSelectedNodeId(fresh.selectedNodeId);
    setTargetLocation(null);
  }, []);

  const handleTriggerSOS = (nodeId: number) => {
    const target = nodes.find((n) => n.id === nodeId);
    if (!target) return;

    const nextSos = !target.sos;
    const updatedNode: TrackerNode = { ...target, sos: nextSos };
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? updatedNode : n)));

    const timeStr =
      new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB";
    const logItem: IncidentLog = {
      id: `log-${Date.now()}`,
      time: timeStr,
      text: nextSos
        ? `DARURAT SOS diaktifkan oleh Unit 0${target.id} (${target.visitorName}) di koordinat ${target.lat.toFixed(5)}, ${target.lng.toFixed(5)}.`
        : `Status SOS Unit 0${target.id} (${target.visitorName}) telah di-reset oleh operator.`,
      type: nextSos ? "danger" : "info",
      unitId: target.id,
      lat: target.lat,
      lng: target.lng,
    };
    setIncidentLogs((prev) => [logItem, ...prev]);
    void postJson("/api/incidents", { node: updatedNode, log: logItem });
  };

  const handleToggleZone = (nodeId: number) => {
    const target = nodes.find((n) => n.id === nodeId);
    if (!target) return;

    const nextZoneVal: TrackerNode["zone"] =
      target.zone === "SAFE"
        ? "BUFFER"
        : target.zone === "BUFFER"
        ? "RESTRICTED"
        : "SAFE";
    const updatedNode: TrackerNode = { ...target, zone: nextZoneVal };
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? updatedNode : n)));

    const timeStr =
      new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      }) + " WIB";
    const logItem: IncidentLog = {
      id: `log-${Date.now()}`,
      time: timeStr,
      text: `Simulasi zona Unit 0${target.id} (${target.visitorName}) berubah ke ${nextZoneVal}.`,
      type:
        nextZoneVal === "RESTRICTED"
          ? "danger"
          : nextZoneVal === "BUFFER"
          ? "warning"
          : "info",
      unitId: target.id,
      lat: target.lat,
      lng: target.lng,
    };
    setIncidentLogs((prev) => [logItem, ...prev]);
    void postJson("/api/incidents", { node: updatedNode, log: logItem });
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

  const handleResetGate = useCallback(
    (nodeId: number) => {
      const target = nodesRef.current.find((n) => n.id === nodeId);
      const resetPatch = {
        lat: MARGAHAYU_GATE_COORDS.lat,
        lng: MARGAHAYU_GATE_COORDS.lng,
        routeIndex: 0,
        trail: [[MARGAHAYU_GATE_COORDS.lat, MARGAHAYU_GATE_COORDS.lng]] as [
          number,
          number,
        ][],
        distanceMeters: 0,
        speedKmh: 0,
        zone: "SAFE" as const,
        rssi: -76,
        lastPing: "Gerbang Margahayu",
        isSimulating: false,
      };
      setNodes((prev) =>
        prev.map((n) => (n.id === nodeId ? { ...n, ...resetPatch } : n))
      );
      if (target) {
        void postJson("/api/telemetry/sync", {
          nodes: [{ ...target, ...resetPatch }],
          appendLogs: false,
        });
      }
    },
    [postJson]
  );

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

    const syncTimer = setInterval(() => {
      const activeSimNodes = nodesRef.current.filter((n) => n.isSimulating);
      if (activeSimNodes.length > 0) {
        void postJson("/api/telemetry/sync", {
          nodes: activeSimNodes,
          appendLogs: true,
        });
      }
    }, 2500);

    return () => {
      clearInterval(timer);
      clearInterval(syncTimer);
      void postJson("/api/telemetry/sync", {
        nodes: nodesRef.current,
        appendLogs: false,
      });
    };
  }, [hasSimulatingNode, postJson]);

  return (
    <div className="flex h-screen w-full bg-slate-100 text-slate-800 overflow-hidden font-sans">
      {/* Sidebar Navigasi */}
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setIsSidebarOpen(false);
        }}
        onOpenRegistrationModal={() => {
          setIsRegistrationModalOpen(true);
          setIsSidebarOpen(false);
        }}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen((prev) => !prev)}
        activeCount={nodes.length}
      />

      {/* Konten Utama */}
      <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden">
        <Header
          totalVisitors={nodes.length}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          serialConnected={serialConnected}
          serialStatus={serialStatus}
          onConnectSerial={() => serialActionsRef.current?.connect()}
          onDisconnectSerial={() => serialActionsRef.current?.disconnect()}
        />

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
                    onTriggerSOS={handleTriggerSOS}
                    onToggleZone={handleToggleZone}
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
                  nodes={nodes}
                  checkedOutCount={checkedOutVisitors.length}
                  onSelectNode={setSelectedNodeId}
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

          <div className="hidden">
            <RegistrationManager
              nodes={nodes}
              checkedOutVisitors={checkedOutVisitors}
              isModalOpen={isRegistrationModalOpen}
              onOpenModal={() => setIsRegistrationModalOpen(true)}
              onCloseModal={() => setIsRegistrationModalOpen(false)}
              serialActionsRef={serialActionsRef}
              onSerialStateChange={(connected, status) => {
                setSerialConnected(connected);
                setSerialStatus(status);
              }}
              onRegisterSuccess={(newNode) => {
                const logItem: IncidentLog = {
                  id: `log-${Date.now()}`,
                  time: newNode.checkInTime,
                  text: `Check-in aktif: ${newNode.visitorName} (Unit 0${newNode.id}) mulai bergerak dari Gerbang Kantor Resort Margahayu.`,
                  type: "info",
                  unitId: newNode.id,
                  lat: newNode.lat,
                  lng: newNode.lng,
                };
                setNodes((prev) => [...prev.filter((n) => n.id !== newNode.id), newNode]);
                setSelectedNodeId(newNode.id);
                setActiveTab("monitoring");
                if (newNode.lastPing === "Live GPS") {
                  setTargetLocation({
                    lat: newNode.lat,
                    lng: newNode.lng,
                    zoom: 18,
                    timestamp: Date.now(),
                  });
                }
                setIncidentLogs((prev) => [logItem, ...prev]);
                void postJson("/api/visitors/checkin", {
                  node: newNode,
                  log: logItem,
                });
              }}
              onCheckOutSuccess={handleCheckOutVisitor}
              onResetDemo={handleResetDemo}
            />
          </div>

          {activeTab === "analytics" && (
            <AnalyticsReport
              nodes={nodes}
              checkedOutVisitors={checkedOutVisitors}
              incidentLogs={incidentLogs}
              nrfGpsLogs={nrfGpsLogs}
              serialConnected={serialConnected}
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
