import mqtt from "mqtt";

const MQTT_BROKER_URL =
  process.env.MQTT_BROKER_URL || "mqtt://broker.hivemq.com:1883";
const NEXT_API_BASE =
  process.env.NEXT_API_BASE || "http://127.0.0.1:5173";

const TOPICS = [
  "smartvisitor/tracker",
  "smartvisitor/sos",
  "smartvisitor/rfid",
];

let cachedNodes = [];
let lastCacheAt = 0;

async function getNodes() {
  const now = Date.now();
  if (cachedNodes.length > 0 && now - lastCacheAt < 5000) {
    return cachedNodes;
  }
  const res = await fetch(`${NEXT_API_BASE}/api/dashboard`);
  if (!res.ok) throw new Error(`GET /api/dashboard -> ${res.status}`);
  const data = await res.json();
  if (Array.isArray(data.nodes)) {
    cachedNodes = data.nodes;
    lastCacheAt = now;
  }
  return cachedNodes;
}

function nowTimeLabel() {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

async function handleTrackerPacket(data) {
  const trackerId = Number(data.trackerId);
  if (!Number.isInteger(trackerId)) return;

  const nodes = await getNodes();
  const existing = nodes.find((n) => n.id === trackerId);
  if (!existing) {
    console.warn(`[MQTT] Tracker #${trackerId} belum terdaftar di node aktif.`);
    return;
  }

  const lat = Number(data.lat) || existing.lat;
  const lng = Number(data.lng) || existing.lng;
  const isSos = data.sos === 1 || data.sos === true;

  const updatedNode = {
    ...existing,
    lat,
    lng,
    sos: isSos ? true : existing.sos,
    sequenceNumber: Number(data.seq) || existing.sequenceNumber + 1,
    lastPing: nowTimeLabel(),
    isSimulating: false,
  };

  // Update cache lokal
  cachedNodes = nodes.map((n) => (n.id === trackerId ? updatedNode : n));

  const res = await fetch(`${NEXT_API_BASE}/api/telemetry/sync`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nodes: [updatedNode],
      appendLogs: true,
    }),
  });

  if (!res.ok) {
    console.error(`[API] /api/telemetry/sync gagal (${res.status})`);
  }
}

async function handleSosPacket(data) {
  const trackerId = Number(data.trackerId);
  if (!Number.isInteger(trackerId)) return;

  const nodes = await getNodes();
  const existing = nodes.find((n) => n.id === trackerId);
  if (!existing) return;

  const lat = Number(data.lat) || existing.lat;
  const lng = Number(data.lng) || existing.lng;

  const updatedNode = {
    ...existing,
    lat,
    lng,
    sos: true,
    sequenceNumber: Number(data.seq) || existing.sequenceNumber + 1,
    lastPing: nowTimeLabel(),
  };

  const log = {
    id: `sos-${trackerId}-${Date.now()}`,
    time: nowTimeLabel(),
    text: `SOS DARURAT dari ${existing.visitorName} (Unit 0${trackerId})!`,
    type: "danger",
    unitId: trackerId,
    lat,
    lng,
  };

  const res = await fetch(`${NEXT_API_BASE}/api/incidents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ node: updatedNode, log }),
  });

  if (res.ok) {
    console.log(`[SOS] Alert Unit #${trackerId} tersimpan ke database!`);
  } else {
    console.error(`[API] /api/incidents gagal (${res.status})`);
  }
}

async function handleRfidTap(data) {
  const rfid = String(data.rfid || "").trim().toUpperCase();
  if (!rfid) return;

  const nodes = await getNodes();
  const activeNode = nodes.find(
    (n) => String(n.rfidUid || "").trim().toUpperCase() === rfid
  );

  if (activeNode) {
    // Pengunjung sudah check-in -> Tap gerbang dianggap Check-Out
    const checkOutTime = nowTimeLabel();
    const historyItem = {
      id: `hist-${activeNode.id}-${Date.now()}`,
      name: activeNode.visitorName,
      phone: activeNode.phone || "-",
      rfidUid: activeNode.rfidUid,
      trackerId: activeNode.id,
      checkIn: activeNode.checkInTime || "-",
      checkOut: checkOutTime,
      status: "CHECKED_OUT",
      lastZone: activeNode.zone,
      lastLat: activeNode.lat,
      lastLng: activeNode.lng,
    };

    const log = {
      id: `gate-out-${activeNode.id}-${Date.now()}`,
      time: checkOutTime,
      text: `Gerbang RFID: ${activeNode.visitorName} (Unit 0${activeNode.id}) Check-Out.`,
      type: "info",
      unitId: activeNode.id,
      lat: activeNode.lat,
      lng: activeNode.lng,
    };

    const res = await fetch(`${NEXT_API_BASE}/api/visitors/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trackerId: activeNode.id,
        historyItem,
        log,
      }),
    });

    if (res.ok) {
      cachedNodes = nodes.filter((n) => n.id !== activeNode.id);
      console.log(`[RFID] ${rfid} -> Check-Out Unit #${activeNode.id}`);
    }
  } else {
    console.log(
      `[RFID] Kartu ${rfid} terbaca di gerbang (belum terhubung ke visitor aktif).`
    );
  }
}

console.log(`[MQTT Bridge] Menghubungkan ke ${MQTT_BROKER_URL}...`);
const client = mqtt.connect(MQTT_BROKER_URL);

client.on("connect", () => {
  console.log("[MQTT Bridge] Terhubung! Subscribe topik:", TOPICS.join(", "));
  client.subscribe(TOPICS);
});

client.on("message", async (topic, message) => {
  try {
    const data = JSON.parse(message.toString());
    if (topic === "smartvisitor/tracker") {
      await handleTrackerPacket(data);
    } else if (topic === "smartvisitor/sos") {
      await handleSosPacket(data);
    } else if (topic === "smartvisitor/rfid") {
      await handleRfidTap(data);
    }
  } catch (err) {
    console.error(`[MQTT Bridge] Error proses ${topic}:`, err.message);
  }
});

client.on("error", (err) => {
  console.error("[MQTT Bridge] Error koneksi:", err.message);
});
