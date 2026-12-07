"use client";

import React, { useEffect, useRef, memo } from "react";
import L from "leaflet";
import { Play, Pause, RotateCcw, Crosshair, Volume2 } from "lucide-react";
import type { TrackerNode } from "@/lib/types";
import { MARGAHAYU_GATE_COORDS, SMOOTH_MARGAHAYU_ROUTE } from "@/lib/margahayuRoute";

interface MapViewerProps {
  nodes: TrackerNode[];
  selectedNodeId: number | null;
  onSelectNode: (id: number) => void;
  onToggleSimulate?: (id: number) => void;
  onTriggerSOS?: (id: number) => void;
  onToggleZone?: (id: number) => void;
  onResetGate?: (id: number) => void;
  targetLocation?: { lat: number; lng: number; zoom: number; timestamp?: number } | null;
  visibleLayers?: {
    pemanfaatan: boolean;
    danau: boolean;
    jalan: boolean;
    hutan: boolean;
    fasilitas: boolean;
  };
}

const MapViewer = memo(function MapViewer({
  nodes,
  selectedNodeId,
  onSelectNode,
  onToggleSimulate,
  onTriggerSOS,
  onToggleZone,
  onResetGate,
  targetLocation,
  visibleLayers = { pemanfaatan: true, danau: true, jalan: true, hutan: true, fasilitas: true },
}: MapViewerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<{ [key: number]: L.Marker }>({});
  const trailsRef = useRef<{ [key: number]: L.Polyline }>({});
  const plannedRouteRef = useRef<L.Polyline | null>(null);
  const [mapMode, setMapMode] = React.useState<"google-hybrid" | "google-sat" | "topo">("google-hybrid");
  const [streetViewOpen, setStreetViewOpen] = React.useState<boolean>(false);
  const [followSelected, setFollowSelected] = React.useState<boolean>(true);
  const [trackingMyLocation, setTrackingMyLocation] = React.useState<boolean>(false);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const myLocationMarkerRef = useRef<L.CircleMarker | null>(null);
  const myAccuracyCircleRef = useRef<L.Circle | null>(null);
  const geoWatchIdRef = useRef<number | null>(null);
  const geojsonLayersRef = useRef<{ [key: string]: L.Layer[] }>({
    pemanfaatan: [],
    danau: [],
    jalan: [],
    hutan: [],
    fasilitas: [],
  });

  // Zoom to targetLocation if provided
  useEffect(() => {
    if (mapInstanceRef.current && targetLocation) {
      mapInstanceRef.current.flyTo(
        [targetLocation.lat, targetLocation.lng],
        targetLocation.zoom,
        { duration: 1.2 }
      );
      setFollowSelected(true);
    }
  }, [targetLocation]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Titik Pusat Utama Tepat di Kompleks PLG Way Kambas (Google Maps: -5.12148, 105.74117)
    const centerPoint: L.LatLngTuple = [-5.12148, 105.74117];

    const map = L.map(mapContainerRef.current, {
      center: centerPoint,
      zoom: 18, // Zoom dekat tajam tepat di komplek danau & arena gajah PLG
      maxZoom: 21,
      minZoom: 13,
      zoomControl: false,
      attributionControl: false,
      preferCanvas: true,
      fadeAnimation: true,
      markerZoomAnimation: true,
    });
    mapInstanceRef.current = map;

    // Otomatis fokus ke lokasi perangkat saat ini (real-time & presisi tinggi)
    if ("geolocation" in navigator) {
      let firstFix = true;
      geoWatchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          const accText = `Lokasi Saya (±${Math.round(accuracy)} m)`;

          if (!myAccuracyCircleRef.current) {
            myAccuracyCircleRef.current = L.circle([latitude, longitude], {
              radius: accuracy,
              color: "#3b82f6",
              weight: 1,
              fillColor: "#3b82f6",
              fillOpacity: 0.12,
            }).addTo(map);
          } else {
            myAccuracyCircleRef.current.setLatLng([latitude, longitude]);
            myAccuracyCircleRef.current.setRadius(accuracy);
          }

          if (!myLocationMarkerRef.current) {
            myLocationMarkerRef.current = L.circleMarker([latitude, longitude], {
              radius: 8,
              color: "#ffffff",
              weight: 2.5,
              fillColor: "#2563eb",
              fillOpacity: 1,
            })
              .bindTooltip(accText, { direction: "top" })
              .addTo(map);
          } else {
            myLocationMarkerRef.current.setLatLng([latitude, longitude]);
            myLocationMarkerRef.current.setTooltipContent(accText);
          }

          if (firstFix) {
            firstFix = false;
            map.setView([latitude, longitude], 19, { animate: true });
          } else {
            map.panTo([latitude, longitude], { animate: true, duration: 0.4 });
          }
        },
        (err) => {
          console.warn("[Geolocation] Tidak dapat membaca lokasi perangkat:", err.message);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
      );
    }

    // 1. Basemap Google Maps Hybrid Asli (Satelit Ultra Tajam + Label Jalan Resmi Google)
    const googleHybridLayer = L.tileLayer(
      "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
      {
        subdomains: ["0", "1", "2", "3"],
        maxZoom: 21,
        maxNativeZoom: 20,
        attribution: "Google Maps Imagery & Road Network",
      }
    ).addTo(map);
    tileLayerRef.current = googleHybridLayer;

    // Zoom control di pojok kanan bawah
    L.control.zoom({ position: "bottomright" }).addTo(map);

    // Invalidate size observer to ensure leaflet smoothly resizes to container
    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current && (map as unknown as { _mapPane?: HTMLElement })._mapPane) {
        map.invalidateSize();
      }
    });
    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    // =========================================================================
    // LAYER DETAIL MIKRO KAWASAN PLG WAY KAMBAS
    // Dipetakan presisi 1:1 mengikuti Google Maps (Danau, Jalan, Arena, Hutan, Fasilitas)
    // =========================================================================

    fetch("/plg_real_features.geojson")
      .then((res) => res.json())
      .then((geoData) => {
        // Reset layer refs
        geojsonLayersRef.current = { pemanfaatan: [], danau: [], jalan: [], hutan: [], fasilitas: [] };

        L.geoJSON(geoData, {
          style: (feature) => {
            const props = feature?.properties || {};
            const isLine = feature?.geometry?.type === "LineString";
            return {
              color: props.color || "#16a34a",
              weight: props.weight || (isLine ? 3.5 : 2),
              fillColor: props.fillColor || "#22c55e",
              fillOpacity: props.fillOpacity || 0.15, // Transparansi 15% presisi
              dashArray: props.dashArray || undefined,
            };
          },
          onEachFeature: (feature, layer) => {
            const props = feature.properties || {};
            const cat = props.category;

            if (cat === "perairan") {
              geojsonLayersRef.current.danau.push(layer);
            } else if (cat === "jalan") {
              geojsonLayersRef.current.jalan.push(layer);
            } else if (cat === "hutan") {
              geojsonLayersRef.current.hutan.push(layer);
            } else if (cat === "fasilitas") {
              geojsonLayersRef.current.fasilitas.push(layer);
            } else {
              geojsonLayersRef.current.pemanfaatan.push(layer);
            }

            layer.bindTooltip(
              `<div class="p-1 font-sans">
                <strong style="color: ${props.color || '#16a34a'}; font-size: 13px;">${props.name || "Fitur Kawasan PLG"}</strong><br/>
                <span class="text-xs text-slate-800">${props.description || ""}</span>
              </div>`,
              {
                sticky: true,
                className: "custom-leaflet-tooltip-safe",
              }
            );
          },
        }).addTo(map);

        if (!targetLocation) {
          map.setView([-5.12148, 105.74117], 17);
        }
      })
      .catch((err) => {
        console.warn("Gagal memuat GeoJSON real features PLG:", err);
      });

    // Matikan auto-follow bila user menggeser peta secara manual
    map.on("dragstart", () => {
      setFollowSelected(false);
    });

    // Pin Gerbang Awal Check-In: Kantor Resort Margahayu
    const gateIcon = L.divIcon({
      html: `
        <div class="flex items-center justify-center w-8 h-8 rounded-full border-2 border-white bg-[#0d3f2d] text-emerald-200 shadow-lg">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 21h18"/>
            <path d="M5 21V7l8-4v18"/>
            <path d="M19 21V11l-6-4"/>
            <path d="M9 9v.01"/><path d="M9 12v.01"/><path d="M9 15v.01"/><path d="M9 18v.01"/>
          </svg>
        </div>
      `,
      className: "custom-gate-icon",
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    const gateMarker = L.marker([MARGAHAYU_GATE_COORDS.lat, MARGAHAYU_GATE_COORDS.lng], {
      icon: gateIcon,
    }).addTo(map);
    gateMarker.bindTooltip("Gerbang Check-In · Kantor Resort Margahayu", {
      permanent: true,
      direction: "top",
      offset: [0, -18],
      className:
        "bg-[#104f38]/95 text-white font-sans text-[11px] px-2.5 py-1 rounded-md shadow-md border border-white/20 font-semibold",
    });

    // LoRa Gateway Marker Posko PLG Way Kambas (Terletak di Kantor/Pos Masuk PLG)
    const gatewayIcon = L.divIcon({
      html: `
        <div class="flex items-center justify-center w-8 h-8 rounded-full border-2 border-white bg-[#104f38] text-white shadow-lg transform hover:scale-110 transition-transform">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/>
            <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/>
            <circle cx="12" cy="12" r="2.2" fill="#34d399"/>
            <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/>
            <path d="M19.1 4.9C23 8.8 23 15.2 19.1 19.1"/>
          </svg>
        </div>
      `,
      className: "custom-gateway-icon",
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    const gwMarker = L.marker([-5.1200, 105.7405], { icon: gatewayIcon }).addTo(map);
    gwMarker.bindTooltip("LoRa Gateway Posko PLG (LILYGO T3S3 - 921.5 MHz)", {
      permanent: true,
      direction: "top",
      offset: [0, -18],
      className: "bg-slate-900/90 text-white font-sans text-xs px-2.5 py-1 rounded-md shadow-md border border-white/10 font-medium",
    });

    mapInstanceRef.current = map;

    // Otomatis fokus ke lokasi perangkat saat ini (real-time & presisi tinggi)
    if ("geolocation" in navigator) {
      let firstFix = true;
      geoWatchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          const accText = `Lokasi Saya (±${Math.round(accuracy)} m)`;

          if (!myAccuracyCircleRef.current) {
            myAccuracyCircleRef.current = L.circle([latitude, longitude], {
              radius: accuracy,
              color: "#3b82f6",
              weight: 1,
              fillColor: "#3b82f6",
              fillOpacity: 0.12,
            }).addTo(map);
          } else {
            myAccuracyCircleRef.current.setLatLng([latitude, longitude]);
            myAccuracyCircleRef.current.setRadius(accuracy);
          }

          if (!myLocationMarkerRef.current) {
            myLocationMarkerRef.current = L.circleMarker([latitude, longitude], {
              radius: 8,
              color: "#ffffff",
              weight: 2.5,
              fillColor: "#2563eb",
              fillOpacity: 1,
            })
              .bindTooltip(accText, { direction: "top" })
              .addTo(map);
          } else {
            myLocationMarkerRef.current.setLatLng([latitude, longitude]);
            myLocationMarkerRef.current.setTooltipContent(accText);
          }

          if (firstFix) {
            firstFix = false;
            map.setView([latitude, longitude], 19, { animate: true });
          } else {
            map.panTo([latitude, longitude], { animate: true, duration: 0.4 });
          }
        },
        (err) => {
          console.warn("[Geolocation] Tidak dapat membaca lokasi perangkat:", err.message);
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
      );
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Handler toggle basemap satelit Google vs Map OSM
  const toggleBasemap = (mode: "google-hybrid" | "google-sat" | "topo") => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    if (mode === "google-hybrid") {
      tileLayerRef.current = L.tileLayer(
        "https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}",
        { subdomains: ["0", "1", "2", "3"], maxZoom: 21, maxNativeZoom: 20, attribution: "Google Hybrid" }
      ).addTo(map);
    } else if (mode === "google-sat") {
      tileLayerRef.current = L.tileLayer(
        "https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}",
        { subdomains: ["0", "1", "2", "3"], maxZoom: 21, maxNativeZoom: 20, attribution: "Google Satellite" }
      ).addTo(map);
    } else {
      tileLayerRef.current = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        { maxZoom: 19, attribution: "OpenStreetMap" }
      ).addTo(map);
    }
    setMapMode(mode);
  };

  // Effect untuk buka / tutup layer zonasi secara dinamis
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const layersMap = geojsonLayersRef.current;
    Object.keys(visibleLayers).forEach((key) => {
      const isVisible = visibleLayers[key as keyof typeof visibleLayers];
      const layers = layersMap[key] || [];

      layers.forEach((layer) => {
        if (isVisible) {
          if (!map.hasLayer(layer)) {
            map.addLayer(layer);
          }
        } else {
          if (map.hasLayer(layer)) {
            map.removeLayer(layer);
          }
        }
      });
    });
  }, [visibleLayers]);

  // Update posisi marker, jejak GPS (trail), dan kamera follow secara efisien
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const activeIds = new Set(nodes.map((n) => n.id));

    // Hapus marker dan trail node yang sudah check-out
    Object.keys(markersRef.current).forEach((idKey) => {
      const idNum = Number(idKey);
      if (!activeIds.has(idNum)) {
        markersRef.current[idNum].remove();
        delete markersRef.current[idNum];
        if (trailsRef.current[idNum]) {
          trailsRef.current[idNum].remove();
          delete trailsRef.current[idNum];
        }
      }
    });

    // Tampilkan preview garis rute jalan tipis bila ada node yang sedang simulasi
    const anySimulating = nodes.some((n) => n.isSimulating);
    if (anySimulating && !plannedRouteRef.current) {
      plannedRouteRef.current = L.polyline(SMOOTH_MARGAHAYU_ROUTE, {
        color: "#ffffff",
        weight: 2,
        opacity: 0.45,
        dashArray: "6 6",
      }).addTo(map);
    } else if (!anySimulating && plannedRouteRef.current) {
      plannedRouteRef.current.remove();
      plannedRouteRef.current = null;
    }

    nodes.forEach((node) => {
      const isSelected = selectedNodeId === node.id;
      const statusBg = node.sos
        ? "bg-rose-600 text-white border-white"
        : node.zone === "RESTRICTED"
        ? "bg-rose-500 text-white border-white"
        : node.zone === "BUFFER"
        ? "bg-amber-500 text-white border-white"
        : "bg-[#104f38] text-white border-white";

      const trailColor = node.sos || node.zone === "RESTRICTED"
        ? "#e11d48"
        : node.zone === "BUFFER"
        ? "#f59e0b"
        : "#10b981";

      // Render breadcrumb jejak GPS node bila memiliki > 1 titik
      if (node.trail && node.trail.length > 1) {
        if (trailsRef.current[node.id]) {
          trailsRef.current[node.id].setLatLngs(node.trail);
          trailsRef.current[node.id].setStyle({ color: trailColor });
        } else {
          trailsRef.current[node.id] = L.polyline(node.trail, {
            color: trailColor,
            weight: 4,
            opacity: 0.9,
            lineCap: "round",
            lineJoin: "round",
          }).addTo(map);
        }
      } else if (trailsRef.current[node.id]) {
        trailsRef.current[node.id].remove();
        delete trailsRef.current[node.id];
      }

      const iconHtml = `
        <div class="relative cursor-pointer group transform-gpu">
          <div class="flex items-center justify-center w-8 h-8 rounded-full border-2 ${statusBg} ${
            isSelected ? "ring-4 ring-emerald-300 scale-110" : ""
          } text-xs font-bold shadow-md transition-all duration-150 hover:scale-115">
            ${node.id}
          </div>
          ${
            node.sos || node.isSimulating
              ? `<span class="absolute -top-1 -right-1 flex h-3 w-3"><span class="animate-ping absolute inline-flex h-full w-full rounded-full ${
                  node.sos ? "bg-rose-400" : "bg-emerald-400"
                } opacity-75"></span><span class="relative inline-flex rounded-full h-3 w-3 ${
                  node.sos ? "bg-rose-600" : "bg-emerald-500"
                }"></span></span>`
              : ""
          }
        </div>
      `;

      const customIcon = L.divIcon({
        html: iconHtml,
        className: "custom-tracker-marker",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      if (markersRef.current[node.id]) {
        markersRef.current[node.id].setLatLng([node.lat, node.lng]);
        markersRef.current[node.id].setIcon(customIcon);
      } else {
        const marker = L.marker([node.lat, node.lng], { icon: customIcon }).addTo(map);
        marker.on("click", () => {
          onSelectNode(node.id);
        });
        marker.bindTooltip(`Unit 0${node.id} - ${node.visitorName}`, {
          direction: "top",
          offset: [0, -18],
          className:
            "bg-slate-900/90 text-white font-sans text-xs px-2.5 py-1 rounded-md shadow-md border border-white/10 font-medium",
        });
        markersRef.current[node.id] = marker;
      }

      // Ikuti pergerakan node terpilih bila mode follow aktif dan node sedang bergerak
      if (isSelected && node.isSimulating && followSelected) {
        map.panTo([node.lat, node.lng], { animate: true, duration: 0.5 });
      }
    });
  }, [nodes, selectedNodeId, onSelectNode, followSelected]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];

  return (
    <div className="relative w-full h-full min-h-[400px] rounded-2xl overflow-hidden border border-slate-200/90 shadow-xs flex-1">
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Floating Basemap Switcher ala Google Maps (Pojok Kiri Atas) */}
      <div className="absolute top-3 left-3 md:top-4 md:left-4 z-[60] flex items-center bg-white/95 backdrop-blur-md p-1 rounded-xl border border-slate-200/80 shadow-md gap-1 max-w-[calc(100%-24px)] overflow-x-auto">
        <button
          type="button"
          onClick={() => {
            setStreetViewOpen(false);
            toggleBasemap("google-hybrid");
          }}
          className={`px-2.5 py-1.5 md:px-3 text-[11px] md:text-xs font-semibold rounded-lg transition-all shrink-0 cursor-pointer ${
            !streetViewOpen && mapMode === "google-hybrid"
              ? "bg-[#104f38] text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          Google Satelit
        </button>
        <button
          type="button"
          onClick={() => {
            setStreetViewOpen(false);
            toggleBasemap("topo");
          }}
          className={`px-2.5 py-1.5 md:px-3 text-[11px] md:text-xs font-semibold rounded-lg transition-all shrink-0 cursor-pointer ${
            !streetViewOpen && mapMode === "topo"
              ? "bg-[#104f38] text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          Peta Jalan
        </button>
        <button
          type="button"
          onClick={() => setStreetViewOpen((prev) => !prev)}
          className={`px-2.5 py-1.5 md:px-3 text-[11px] md:text-xs font-semibold rounded-lg transition-all shrink-0 cursor-pointer ${
            streetViewOpen
              ? "bg-[#104f38] text-white shadow-xs"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          Street View 360°
        </button>
      </div>

      {/* Floating Live GPS Tracker Control HUD (Pojok Kiri Bawah) */}
      {(() => {
        const activeNode = nodes.find((n) => n.id === selectedNodeId) ?? nodes[0];
        if (!activeNode) return null;
        const statusLabel =
          activeNode.status === "SOS"
            ? "SOS"
            : activeNode.status === "OUT_OF_ZONE"
            ? "Keluar Zona"
            : "Aman";
        const statusColor =
          activeNode.status === "SOS"
            ? "text-rose-400"
            : activeNode.status === "OUT_OF_ZONE"
            ? "text-amber-400"
            : "text-emerald-400";
        return (
          <div className="absolute bottom-3 left-3 z-[30] flex flex-wrap items-end gap-2.5 pointer-events-none select-none">
            <div className="max-w-[270px] rounded-xl bg-black/65 backdrop-blur-sm text-white px-3.5 py-2.5 shadow-lg border border-white/10">
              <div className="flex items-center justify-between gap-3 mb-1">
                <span className="text-xs font-semibold tracking-tight truncate">
                  {activeNode.visitorName}
                </span>
                <span className="text-[10px] font-medium text-white/75 shrink-0">
                  Unit {String(activeNode.id).padStart(2, "0")}
                </span>
              </div>
              <div className="text-[11px] leading-snug text-white/85 space-y-0.5 tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/65">Status</span>
                  <span className={`font-semibold ${statusColor}`}>• {statusLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/65">RFID</span>
                  <span className="font-medium">{activeNode.rfidUid}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/65">GPS</span>
                  <span className="font-medium">
                    {activeNode.lat.toFixed(5)}, {activeNode.lng.toFixed(5)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/65">Baterai</span>
                  <span className="font-medium">{activeNode.battery}%</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white/65">RSSI</span>
                  <span className="font-medium text-emerald-300">{activeNode.rssi} dBm</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                onClick={() => onToggleSimulate?.(activeNode.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-white shadow-md transition-all cursor-pointer active:scale-95 ${
                  activeNode.isSimulating
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-[#11422e] hover:bg-[#0d3524]"
                }`}
              >
                {activeNode.isSimulating ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                GPS
              </button>

              <button
                type="button"
                onClick={() => onTriggerSOS?.(activeNode.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-white shadow-md transition-all cursor-pointer active:scale-95 ${
                  activeNode.sos
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-[#11422e] hover:bg-[#0d3524]"
                }`}
              >
                SOS
              </button>

              <button
                type="button"
                onClick={() => onToggleZone?.(activeNode.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-white shadow-md transition-all cursor-pointer active:scale-95 ${
                  activeNode.status === "OUT_OF_ZONE"
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-[#11422e] hover:bg-[#0d3524]"
                }`}
              >
                Zona
              </button>

              <button
                type="button"
                onClick={() => {
                  setFollowSelected(true);
                  mapInstanceRef.current?.setView([activeNode.lat, activeNode.lng], 17, {
                    animate: true,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-white bg-[#11422e] hover:bg-[#0d3524] shadow-md transition-all cursor-pointer active:scale-95"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Pusatkan
              </button>
            </div>
          </div>
        );
      })()}


      {/* Street View 360 Google Maps - Full Bersih Tanpa Banner Apapun */}
      {streetViewOpen && (
        <div className="absolute inset-0 z-[40] bg-white w-full h-full">
          <iframe
            src="https://www.google.com/maps/embed?pb=!4v1740000000000!6m8!1m7!1sCAoSLEFGMVFpcE1mNEJ5Z0tLMGkzaW5qVzRIdjFFY2tZNDZkVnlrbjlZNm1hVElZ!2m2!1d-5.1216352!2d105.7414549!3f127.39!4f79.34!5f0.7820865974627469"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen={true}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full h-full block"
          />
        </div>
      )}
    </div>
  );
});

export default MapViewer;
