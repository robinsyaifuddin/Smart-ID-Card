import React, { useState, useMemo, useRef, useEffect, useCallback, memo } from "react";
import { createPortal } from "react-dom";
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
  Navigation,
  X
} from "lucide-react";
import type { NrfGpsLog, TrackerNode, VisitorHistoryRecord } from "@/lib/types";
import { MARGAHAYU_GATE_COORDS, haversineMeters } from "@/lib/margahayuRoute";
import ExcelDataTable, { type ExcelColumnDef, type ExcelFilterDef } from "@/components/ExcelDataTable";

interface RegistrationManagerProps {
  nodes?: TrackerNode[];
  checkedOutVisitors?: VisitorHistoryRecord[];
  onRegisterSuccess?: (newNode: TrackerNode) => void;
  onCheckOutSuccess?: (trackerId: number) => void;
  onResetDemo?: () => void;
  isModalOpen?: boolean;
  onOpenModal?: () => void;
  onCloseModal?: () => void;
  onSerialStateChange?: (connected: boolean, status: string) => void;
  serialActionsRef?: React.MutableRefObject<{ connect: () => void; disconnect: () => void } | null>;
}

const RegistrationManager = memo(function RegistrationManager({
  nodes = [],
  checkedOutVisitors = [],
  onRegisterSuccess,
  onCheckOutSuccess,
  onResetDemo,
  isModalOpen = false,
  onOpenModal,
  onCloseModal,
  onSerialStateChange,
  serialActionsRef,
}: RegistrationManagerProps) {

  // Mode Gate Form: "checkin" or "checkout"
  const [gateMode, setGateMode] = useState<"checkin" | "checkout">("checkin");

  // Form Check-In State
  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formRfid, setFormRfid] = useState("");
  const [autoStartGpsSim, setAutoStartGpsSim] = useState(false);

  const nodesRef = useRef(nodes);
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);
  const latestGpsRef = useRef<Record<number, { lat: number; lng: number }>>({});
  const browserGpsRef = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          browserGpsRef.current = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
        },
        () => {},
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  }, []);

  // Quick Check-Out Tap State
  const [checkoutScanUid, setCheckoutScanUid] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    if (!successMsg) return;
    const timer = setTimeout(() => setSuccessMsg(""), 2000);
    return () => clearTimeout(timer);
  }, [successMsg]);
  const [pendingCheckoutVisitor, setPendingCheckoutVisitor] = useState<VisitorHistoryRecord | null>(null);

  // Web Serial State (ESP32 + RDM6300 + Buzzer via USB)
  const [serialConnected, setSerialConnected] = useState(false);
  const [serialStatus, setSerialStatus] = useState("RDM6300 Belum Terhubung");

  useEffect(() => {
    onSerialStateChange?.(serialConnected, serialStatus);
  }, [serialConnected, serialStatus, onSerialStateChange]);
  const portRef = useRef<any>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<string> | null>(null);
  const writerRef = useRef<WritableStreamDefaultWriter<string> | null>(null);
  const readableClosedRef = useRef<Promise<void> | null>(null);
  const writableClosedRef = useRef<Promise<void> | null>(null);
  const keepReadingRef = useRef(false);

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
    const all = [1];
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
          <span className="font-semibold text-slate-900 whitespace-nowrap">{v.name}</span>
        ),
      },
      {
        id: "phone",
        header: "No. HP",
        sortValue: (v) => v.phone,
        exportValue: (v) => v.phone,
        render: (v) => <span className="tabular-nums text-[11px] text-slate-600 whitespace-nowrap">{v.phone}</span>,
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

    // Sinkronisasi ke Modul Peta GIS: pakai GPS live terbaru, lalu GPS browser, baru fallback ke titik gerbang
    const cachedGps = latestGpsRef.current[tId] ?? browserGpsRef.current;
    const startLat = cachedGps ? cachedGps.lat : MARGAHAYU_GATE_COORDS.lat;
    const startLng = cachedGps ? cachedGps.lng : MARGAHAYU_GATE_COORDS.lng;
    if (onRegisterSuccess) {
      const newNode: TrackerNode = {
        id: tId,
        label: `ID-0${tId} (${formName})`,
        visitorName: formName,
        phone: formPhone.trim() || "-",
        rfidUid: formRfid,
        hardwareMac: `00:1A:2B:3C:4D:${tId > 9 ? tId : `0${tId}`}`,
        checkInTime: checkInTimeStr,
        lat: startLat,
        lng: startLng,
        batteryPct: 96,
        batteryMv: 4120,
        rssi: -76,
        snr: 10.5,
        pdr: 99.8,
        sos: false,
        zone: "SAFE",
        lastPing: cachedGps ? "Live GPS" : "Menunggu GPS",
        sequenceNumber: 1,
        rawPayloadHex: `0${tId}03A84B0F2A`,
        isSimulating: autoStartGpsSim,
        routeIndex: 0,
        trail: [[startLat, startLng]],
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
    setFormRfid("");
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
      setPendingCheckoutVisitor(matched);
      setCheckoutScanUid("");
    } else {
      setSuccessMsg(`Data dengan UID/Tracker "${checkoutScanUid}" tidak ditemukan di daftar aktif.`);
      setTimeout(() => setSuccessMsg(""), 5000);
    }
  };

  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  const sendBuzzerCommand = useCallback(async (cmd: "BEEP:CHECKIN" | "BEEP:CHECKOUT" | "BEEP:ERROR" | "BEEP:SOS_ON" | "BEEP:SOS_OFF") => {
    writeQueueRef.current = writeQueueRef.current
      .then(async () => {
        if (writerRef.current) {
          await writerRef.current.write(`${cmd}\n`);
        }
      })
      .catch((err) => {
        console.error("[WebSerial] Gagal kirim perintah buzzer:", err);
      });
    return writeQueueRef.current;
  }, []);

  useEffect(() => {
    const onBuzzerEvent = (e: Event) => {
      const cmd = (e as CustomEvent).detail;
      if (typeof cmd === "string") {
        void sendBuzzerCommand(cmd as any);
      }
    };
    window.addEventListener("smartvisitor:buzzer", onBuzzerEvent);
    return () => window.removeEventListener("smartvisitor:buzzer", onBuzzerEvent);
  }, [sendBuzzerCommand]);

  const handleIncomingRfidUid = useCallback(
    (rawUid: string) => {
      const uid = rawUid.trim().toUpperCase();
      if (!uid) return;

      const matched = activeVisitors.find(
        (v) => v.rfidUid.trim().toUpperCase() === uid
      );

      if (matched) {
        // Kartu sedang aktif -> Tampilkan pop-up konfirmasi Check-Out terlebih dahulu
        setPendingCheckoutVisitor(matched);
        void sendBuzzerCommand("BEEP:CHECKIN");
      } else {
        // Kartu baru -> Isi form Check-In, buka modal registrasi & bunyikan 1x beep
        setGateMode("checkin");
        setFormRfid(uid);
        onOpenModal?.();
        setSuccessMsg(`Kartu RFID ${uid} terdeteksi — lengkapi nama & nomor HP untuk melanjutkan Check-In.`);
        setTimeout(() => setSuccessMsg(""), 5000);
        void sendBuzzerCommand("BEEP:CHECKIN");
      }
    },
    [activeVisitors, sendBuzzerCommand, onOpenModal]
  );

  const handleIncomingRfidRef = useRef(handleIncomingRfidUid);
  useEffect(() => {
    handleIncomingRfidRef.current = handleIncomingRfidUid;
  }, [handleIncomingRfidUid]);

  const disconnectSerialReader = useCallback(async () => {
    await sendBuzzerCommand("BEEP:CHECKOUT");
    keepReadingRef.current = false;
    setFormRfid("");
    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
        readerRef.current = null;
      }
      if (readableClosedRef.current) {
        await readableClosedRef.current.catch(() => {});
        readableClosedRef.current = null;
      }
    } catch {
      // ignore cancel error
    }
    try {
      if (writerRef.current) {
        await writerRef.current.close();
        writerRef.current = null;
      }
      if (writableClosedRef.current) {
        await writableClosedRef.current.catch(() => {});
        writableClosedRef.current = null;
      }
    } catch {
      // ignore close error
    }
    try {
      if (portRef.current) {
        await portRef.current.close();
        portRef.current = null;
      }
    } catch {
      // ignore port close error
    }
    setSerialConnected(false);
    setSerialStatus("RDM6300 Terputus");
  }, []);

  const connectSerialReader = useCallback(async () => {
    const nav = navigator as Navigator & { serial?: any };
    if (!nav.serial) {
      setSuccessMsg("Browser ini tidak mendukung Web Serial. Gunakan Google Chrome atau Microsoft Edge.");
      setTimeout(() => setSuccessMsg(""), 6000);
      return;
    }

    try {
      const port = await nav.serial.requestPort();
      try {
        if (!port.readable && !port.writable) {
          await port.open({ baudRate: 115200 });
        }
      } catch (openErr: any) {
        if (openErr?.name !== "InvalidStateError") {
          throw openErr;
        }
      }
      portRef.current = port;
      keepReadingRef.current = true;

      // Setup writer untuk kirim perintah BEEP ke ESP32
      if (port.writable && !port.writable.locked) {
        const textEncoder = new TextEncoderStream();
        writableClosedRef.current = textEncoder.readable.pipeTo(port.writable).catch(() => {});
        writerRef.current = textEncoder.writable.getWriter();
      }

      setSerialConnected(true);
      setSerialStatus("RDM6300 Terhubung (USB)");
      void sendBuzzerCommand("BEEP:CHECKIN");
      setSuccessMsg("Reader RFID RDM6300 berhasil terhubung via USB Serial.");
      setTimeout(() => setSuccessMsg(""), 4000);

      // Setup reader untuk baca UID:... dari ESP32
      if (port.readable) {
        const textDecoder = new TextDecoderStream();
        readableClosedRef.current = port.readable.pipeTo(textDecoder.writable).catch(() => {});
        const reader = textDecoder.readable.getReader();
        readerRef.current = reader;

        let buffer = "";
        while (keepReadingRef.current) {
          const { value, done } = await reader.read();
          if (done) break;
          if (!value) continue;

          buffer += value;
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed === "ERR:NRF_NOT_FOUND" || trimmed === "ERR:NRF24L01_NOT_FOUND") {
              setSerialStatus("RDM6300 OK • nRF24L01+ Tidak Terdeteksi");
              setSuccessMsg("ESP32 terhubung, tetapi modul nRF24L01+ tidak terdeteksi! Periksa kabel SPI (CE=4, CSN=5, SCK=18, MISO=19, MOSI=23) & VCC 3.3V.");
            } else if (trimmed === "READY:RDM6300_NRF_USB_GATE" || trimmed === "READY:GATE_STATION_USB") {
              setSerialStatus("RDM6300 & nRF24L01+ Terhubung (USB)");
            } else if (trimmed.startsWith("UID:")) {
              const uid = trimmed.slice(4).trim();
              if (uid) {
                handleIncomingRfidRef.current(uid);
              }
            } else if (trimmed.startsWith("GPS:")) {
              console.log("[USB GATE RX]", trimmed);
              try {
                const pkt = JSON.parse(trimmed.slice(4).trim()) as {
                  trackerId?: number;
                  lat?: number;
                  lng?: number;
                  sos?: number;
                  seq?: number;
                };
                const rawTid = Number(pkt.trackerId);
                const tIdNum = rawTid === 0 ? 1 : rawTid;
                const rawLat = Number(pkt.lat);
                const rawLng = Number(pkt.lng);
                if (
                  Number.isInteger(tIdNum) &&
                  Number.isFinite(rawLat) &&
                  Number.isFinite(rawLng) &&
                  rawLat !== 0 &&
                  rawLng !== 0
                ) {
                  latestGpsRef.current[tIdNum] = { lat: rawLat, lng: rawLng };
                }
                const matchedNode = nodesRef.current.find(
                  (n) => n.id === tIdNum
                );
                if (Number.isInteger(tIdNum)) {
                  const nrfLog: NrfGpsLog = {
                    id: `nrf-usb-${tIdNum}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    trackerId: tIdNum,
                    visitorName: matchedNode?.visitorName,
                    lat: Number.isFinite(rawLat) ? rawLat : 0,
                    lng: Number.isFinite(rawLng) ? rawLng : 0,
                    sos: pkt.sos === 1,
                    seq: Number(pkt.seq) || 0,
                    rawPayload: trimmed,
                    source: "USB_NRF",
                    recordedAt:
                      new Date().toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      }) + " WIB",
                    recordedAtMs: Date.now(),
                  };
                  window.dispatchEvent(
                    new CustomEvent("smartvisitor:nrf-log", {
                      detail: nrfLog,
                    })
                  );
                  void fetch("/api/nrf-logs", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(nrfLog),
                  });
                }
                if (pkt.sos === 1) {
                  void sendBuzzerCommand("BEEP:SOS_ON");
                }
                if (matchedNode) {
                  const nextLat = Number(pkt.lat);
                  const nextLng = Number(pkt.lng);
                  const hasValidCoords =
                    Number.isFinite(nextLat) &&
                    Number.isFinite(nextLng) &&
                    nextLat !== 0 &&
                    nextLng !== 0;

                  const lat = hasValidCoords ? nextLat : matchedNode.lat;
                  const lng = hasValidCoords ? nextLng : matchedNode.lng;
                  const existingTrail = Array.isArray(matchedNode.trail)
                    ? matchedNode.trail
                    : [];
                  const lastPoint = existingTrail[existingTrail.length - 1];
                  const shouldAppendTrail =
                    hasValidCoords &&
                    (!lastPoint ||
                      lastPoint[0] !== lat ||
                      lastPoint[1] !== lng);

                  const isInitialDummyPoint =
                    hasValidCoords &&
                    existingTrail.length === 1 &&
                    (matchedNode.distanceMeters ?? 0) === 0 &&
                    Math.abs(lastPoint[0] - MARGAHAYU_GATE_COORDS.lat) < 0.0001 &&
                    Math.abs(lastPoint[1] - MARGAHAYU_GATE_COORDS.lng) < 0.0001 &&
                    haversineMeters(lastPoint[0], lastPoint[1], lat, lng) > 500;

                  const stepDist =
                    hasValidCoords && lastPoint && !isInitialDummyPoint
                      ? haversineMeters(lastPoint[0], lastPoint[1], lat, lng)
                      : 0;
                  const nextDistance =
                    (matchedNode.distanceMeters ?? 0) + (stepDist >= 0.5 ? stepDist : 0);
                  const nextTrail: [number, number][] = !hasValidCoords
                    ? existingTrail
                    : isInitialDummyPoint
                    ? [[lat, lng]]
                    : shouldAppendTrail
                    ? [...existingTrail, [lat, lng] as [number, number]].slice(-120)
                    : existingTrail;

                  const updatedNode: TrackerNode = {
                    ...matchedNode,
                    lat,
                    lng,
                    sos: pkt.sos === 1 ? true : matchedNode.sos,
                    isSimulating: false,
                    sequenceNumber:
                      Number(pkt.seq) || matchedNode.sequenceNumber + 1,
                    trail: nextTrail,
                    distanceMeters: nextDistance,
                    lastPing: new Date().toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    }),
                  };
                  window.dispatchEvent(
                    new CustomEvent("smartvisitor:telemetry", {
                      detail: updatedNode,
                    })
                  );
                  void fetch("/api/telemetry/sync", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ nodes: [updatedNode], appendLogs: true }),
                  });
                }
              } catch {
                // abaikan baris GPS yang terpotong
              }
            }
          }
        }
      }
    } catch (err: any) {
      if (err?.name !== "NotFoundError") {
        setSuccessMsg(`Gagal menghubungkan port USB: ${err?.message || "Pastikan Serial Monitor Arduino IDE sudah ditutup."}`);
        setTimeout(() => setSuccessMsg(""), 6000);
      }
      await disconnectSerialReader();
    }
  }, [disconnectSerialReader]);

  useEffect(() => {
    if (serialActionsRef) {
      serialActionsRef.current = {
        connect: connectSerialReader,
        disconnect: disconnectSerialReader,
      };
    }
  }, [serialActionsRef, connectSerialReader, disconnectSerialReader]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 tracking-tight">
            Gerbang Operasional &amp; Kontrol
          </h2>
          <p className="text-xs text-slate-500 font-normal mt-0.5">
            Posko registrasi masuk, penautan unit Smart Tracker LoRa, dan validasi pengembalian unit saat keluar gerbang.
          </p>
        </div>
      </div>

      {successMsg &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] w-[calc(100%-2rem)] max-w-md rounded-xl bg-white border border-slate-200 shadow-xl p-4 text-slate-800 animate-in fade-in slide-in-from-top-3 duration-150"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-xs font-semibold text-slate-900">
                  Informasi Gerbang
                </h3>
                <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">
                  {successMsg}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSuccessMsg("")}
                aria-label="Tutup notifikasi"
                className="text-slate-400 hover:text-slate-700 transition-colors shrink-0 p-1 rounded hover:bg-slate-100"
              >
                ✕
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* MAIN DUAL-ACTION GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PANEL KIRI (5 Kolom): Form Gerbang Masuk */}
        <div className="lg:col-span-5 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm space-y-4">
          {/* FORM CHECK-IN */}
          <form onSubmit={handleRegisterCheckIn} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 font-medium mb-1.5">
                    Nama Lengkap <span className="text-rose-500">*</span>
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
                    No WA/Telp <span className="text-slate-400 font-normal">(Opsional)</span>
                  </label>
                  <input
                    type="text"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="cth. 0812-3456-7890"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-slate-50/50 text-slate-800 tabular-nums text-xs transition-colors"
                  />
                </div>
              </div>

              {/* RFID Scanner Section */}
              <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-slate-700">
                  <span className="font-semibold flex items-center gap-1.5 text-xs text-slate-900">
                    <CreditCard className="w-3.5 h-3.5 text-slate-600" />
                    Pindai Kartu
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    value={formRfid}
                    onChange={(e) => setFormRfid(e.target.value)}
                    placeholder="Scan kartu RFID atau ketik UID manual..."
                    title="Otomatis terisi saat kartu RFID dipindai, atau isi manual"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white tabular-nums text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Tracker Allocation */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-slate-600 font-medium text-xs">
                    Alokasi Unit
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

              <button
                type="submit"
                disabled={availableTrackers.length === 0 || !formRfid.trim() || !/\d/.test(formRfid)}
                className="btn-primary w-full py-2.5 text-xs shadow-xs justify-center font-medium mt-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <UserCheck className="w-4 h-4" />
                Konfirmasi Masuk
              </button>
            </form>

          {/* MODAL REGISTRASI TAMU BARU */}
          {isModalOpen &&
            typeof document !== "undefined" &&
            createPortal(
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
                onClick={() => onCloseModal?.()}
              >
                <div
                  className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4 animate-in fade-in zoom-in-95 duration-150"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2.5">
                      <UserPlus className="w-5 h-5 text-emerald-700 shrink-0" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        Registrasi Tamu Baru
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onCloseModal?.()}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                      aria-label="Tutup modal"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      handleRegisterCheckIn(e);
                      onCloseModal?.();
                    }}
                    className="space-y-3.5 text-xs"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <div>
                        <label className="font-semibold flex items-center gap-1.5 text-xs text-slate-900 mb-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-slate-600" />
                          Pindai Kartu
                        </label>
                        <input
                          type="text"
                          required
                          value={formRfid}
                          onChange={(e) => setFormRfid(e.target.value)}
                          placeholder="Scan kartu RFID atau ketik UID manual..."
                          title="Otomatis terisi saat kartu RFID dipindai, atau isi manual"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white tabular-nums text-xs text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-slate-600 font-medium text-xs">
                            Alokasi Unit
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
                          {availableTrackers.length === 0 ? (
                            <option value="">Semua unit sedang dipakai</option>
                          ) : (
                            availableTrackers.map((t) => (
                              <option key={t.id} value={t.id}>
                                Unit 0{t.id} (Baterai {t.battery}% • Siap Pakai)
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-slate-600 font-medium mb-1.5">
                          Nama Lengkap <span className="text-rose-500">*</span>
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
                          No WA/Telp <span className="text-slate-400 font-normal">(Opsional)</span>
                        </label>
                        <input
                          type="text"
                          value={formPhone}
                          onChange={(e) => setFormPhone(e.target.value)}
                          placeholder="cth. 0812-3456-7890"
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 bg-slate-50/50 text-slate-800 tabular-nums text-xs transition-colors"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={availableTrackers.length === 0 || !formRfid.trim() || !/\d/.test(formRfid)}
                      className="btn-primary w-full py-2.5 text-xs shadow-xs justify-center font-medium mt-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <UserCheck className="w-4 h-4" />
                      Konfirmasi Masuk
                    </button>
                  </form>
                </div>
              </div>,
              document.body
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

        {/* PANEL KANAN (7 Kolom): Ringkasan Mini + Tabel Pengunjung Aktif (Fixed Scroll) */}
        <div className="lg:col-span-7 space-y-3.5">
          {/* Ringkasan KPI Mini Sejajar Kesamping */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white border border-slate-200/90 rounded-xl px-3 py-2.5 shadow-sm flex flex-col items-center justify-center text-center">
              <div className="w-9 h-9 rounded-full border-2 border-emerald-500 flex items-center justify-center text-xs font-bold text-slate-900 tabular-nums">
                {String(activeVisitors.length).padStart(2, "0")}
              </div>
              <span className="mt-1.5 text-[11px] font-semibold text-slate-700 leading-tight">
                Di Dalam Kawasan
              </span>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl px-3 py-2.5 shadow-sm flex flex-col items-center justify-center text-center">
              <div className="w-9 h-9 rounded-full border-2 border-blue-500 flex items-center justify-center text-xs font-bold text-slate-900 tabular-nums">
                {String(checkedOutVisitors.length).padStart(2, "0")}
              </div>
              <span className="mt-1.5 text-[11px] font-semibold text-slate-700 leading-tight">
                Telah Keluar
              </span>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-xl px-3 py-2.5 shadow-sm flex flex-col items-center justify-center text-center">
              <div className="w-9 h-9 rounded-full border-2 border-slate-400 flex items-center justify-center text-xs font-bold text-slate-900 tabular-nums">
                {String(availableTrackers.length).padStart(2, "0")}
              </div>
              <span className="mt-1.5 text-[11px] font-semibold text-slate-700 leading-tight">
                Unit Tersedia
              </span>
            </div>
          </div>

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
            defaultPageSize={50}
            maxBodyHeightClass="h-[340px] overflow-y-auto"
            emptyMessage="Tidak ada pengunjung aktif yang cocok dengan pencarian."
          />
        </div>
      </div>

      {/* Pop-up Konfirmasi Check-Out saat Kartu Aktif Di-Tap */}
      {pendingCheckoutVisitor &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                  <LogOut className="w-4 h-4 text-amber-700" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Konfirmasi Check-Out Pengunjung
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Kartu RFID aktif terdeteksi di gerbang keluar.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Nama Wisatawan</span>
                <span className="font-semibold text-slate-900">{pendingCheckoutVisitor.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">No. WhatsApp / HP</span>
                <span className="tabular-nums text-slate-700">{pendingCheckoutVisitor.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">RFID UID</span>
                <span className="font-mono text-slate-800">{pendingCheckoutVisitor.rfidUid}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Unit Tracker</span>
                <span className="font-semibold text-emerald-700">
                  {pendingCheckoutVisitor.trackerId ? `Unit 0${pendingCheckoutVisitor.trackerId}` : "-"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Jam Masuk</span>
                <span className="tabular-nums text-slate-700">{pendingCheckoutVisitor.checkIn}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingCheckoutVisitor(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = pendingCheckoutVisitor;
                  setPendingCheckoutVisitor(null);
                  handleExecuteCheckOut(target.id, target.name, target.trackerId);
                  void sendBuzzerCommand("BEEP:CHECKOUT");
                }}
                className="px-4 py-2 rounded-lg bg-[#104f38] hover:bg-[#0d402d] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Proses Check-Out
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
});

export default RegistrationManager;
