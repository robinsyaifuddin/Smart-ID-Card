import mqtt, { type MqttClient } from "mqtt";
import {
  checkOutVisitorDb,
  getDashboardState,
  insertNrfGpsLogDb,
  recordIncidentAndUpdateNodeDb,
  syncTelemetryBatchDb,
} from "./mysqlDb";
import type { IncidentLog, NrfGpsLog, TrackerNode, VisitorHistoryRecord } from "./types";

const MQTT_BROKER_URL =
  process.env.MQTT_BROKER_URL || "mqtt://broker.hivemq.com:1883";
const TOPIC_TRACKER = "smartvisitor/tracker";
const TOPIC_SOS = "smartvisitor/sos";
const TOPIC_RFID = "smartvisitor/rfid";
const TOPIC_CMD = process.env.MQTT_TOPIC_CMD || "smartvisitor/cmd";

const globalForMqtt = globalThis as unknown as {
  __smartVisitorMqttClient?: MqttClient;
  __smartVisitorMqttStarted?: boolean;
};

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

async function handleTrackerPacket(data: Record<string, unknown>) {
  const trackerId = Number(data.trackerId);
  if (!Number.isInteger(trackerId)) return;

  const { nodes } = await getDashboardState();
  const existing = nodes.find((n) => n.id === trackerId);

  const rawLat = Number(data.lat);
  const rawLng = Number(data.lng);
  const isSos = data.sos === 1 || data.sos === true;
  const seq = Number(data.seq) || (existing ? existing.sequenceNumber + 1 : 0);

  const nrfLog: NrfGpsLog = {
    id: `nrf-mqtt-${trackerId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    trackerId,
    visitorName: existing?.visitorName,
    lat: Number.isFinite(rawLat) ? rawLat : 0,
    lng: Number.isFinite(rawLng) ? rawLng : 0,
    sos: isSos,
    seq,
    rawPayload: JSON.stringify(data),
    source: "MQTT_NRF",
    recordedAt: `${nowTimeLabel()} WIB`,
  };
  await insertNrfGpsLogDb(nrfLog);

  if (!existing) {
    console.warn(`[MQTT] Tracker #${trackerId} belum terdaftar di node aktif.`);
    return;
  }

  const lat = Number.isFinite(rawLat) && rawLat !== 0 ? rawLat : existing.lat;
  const lng = Number.isFinite(rawLng) && rawLng !== 0 ? rawLng : existing.lng;

  const updatedNode: TrackerNode = {
    ...existing,
    lat,
    lng,
    sos: isSos ? true : existing.sos,
    sequenceNumber: seq,
    lastPing: nowTimeLabel(),
    isSimulating: false,
  };

  await syncTelemetryBatchDb([updatedNode], true);
}

async function handleSosPacket(data: Record<string, unknown>) {
  const trackerId = Number(data.trackerId);
  if (!Number.isInteger(trackerId)) return;

  const { nodes } = await getDashboardState();
  const existing = nodes.find((n) => n.id === trackerId);
  if (!existing) return;

  const lat = Number(data.lat) || existing.lat;
  const lng = Number(data.lng) || existing.lng;

  const updatedNode: TrackerNode = {
    ...existing,
    lat,
    lng,
    sos: true,
    sequenceNumber: Number(data.seq) || existing.sequenceNumber + 1,
    lastPing: nowTimeLabel(),
  };

  const log: IncidentLog = {
    id: `sos-${trackerId}-${Date.now()}`,
    time: nowTimeLabel(),
    text: `SOS DARURAT dari ${existing.visitorName} (Unit 0${trackerId})!`,
    type: "danger",
    unitId: trackerId,
    lat,
    lng,
  };

  await recordIncidentAndUpdateNodeDb(updatedNode, log);
  console.log(`[MQTT SOS] Alert Unit #${trackerId} tersimpan ke MySQL.`);
}

async function handleRfidTap(data: Record<string, unknown>) {
  const rfid = String(data.rfid || "")
    .trim()
    .toUpperCase();
  if (!rfid) return;

  const { nodes } = await getDashboardState();
  const activeNode = nodes.find(
    (n) => String(n.rfidUid || "").trim().toUpperCase() === rfid
  );

  if (activeNode) {
    const checkOutTime = nowTimeLabel();
    const historyItem: VisitorHistoryRecord = {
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

    const log: IncidentLog = {
      id: `gate-out-${activeNode.id}-${Date.now()}`,
      time: checkOutTime,
      text: `Gerbang RFID: ${activeNode.visitorName} (Unit 0${activeNode.id}) Check-Out.`,
      type: "info",
      unitId: activeNode.id,
      lat: activeNode.lat,
      lng: activeNode.lng,
    };

    await checkOutVisitorDb(activeNode.id, historyItem, log);
    console.log(`[MQTT RFID] ${rfid} -> Check-Out Unit #${activeNode.id}`);
  } else {
    console.log(
      `[MQTT RFID] Kartu ${rfid} terbaca di gerbang (belum terhubung ke visitor aktif).`
    );
  }
}

export function startMqttWorker(): MqttClient {
  if (globalForMqtt.__smartVisitorMqttClient && globalForMqtt.__smartVisitorMqttStarted) {
    return globalForMqtt.__smartVisitorMqttClient;
  }

  console.log(`[MQTT Worker] Menghubungkan ke ${MQTT_BROKER_URL}...`);
  const client = mqtt.connect(MQTT_BROKER_URL, {
    reconnectPeriod: 5000,
    connectTimeout: 5000,
  });

  client.on("connect", () => {
    console.log("[MQTT Worker] Terhubung & aktif bersama Next.js!");
    client.subscribe([TOPIC_TRACKER, TOPIC_SOS, TOPIC_RFID]);
  });

  client.on("message", async (topic, message) => {
    try {
      const data = JSON.parse(message.toString()) as Record<string, unknown>;
      if (topic === TOPIC_TRACKER) {
        await handleTrackerPacket(data);
      } else if (topic === TOPIC_SOS) {
        await handleSosPacket(data);
      } else if (topic === TOPIC_RFID) {
        await handleRfidTap(data);
      }
    } catch (err) {
      console.error(`[MQTT Worker] Error proses ${topic}:`, err);
    }
  });

  client.on("error", (err) => {
    console.error("[MQTT Worker] Error koneksi:", err.message);
  });

  globalForMqtt.__smartVisitorMqttClient = client;
  globalForMqtt.__smartVisitorMqttStarted = true;
  return client;
}

export async function publishBuzzerCommand(
  trackerId: number,
  cmd: 0 | 1
): Promise<void> {
  const client = startMqttWorker();
  const payload = `${trackerId},${cmd}`;

  if (client.connected) {
    await new Promise<void>((resolve, reject) => {
      client.publish(TOPIC_CMD, payload, { qos: 1 }, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Timeout koneksi ke MQTT Broker"));
    }, 5000);

    client.once("connect", () => {
      clearTimeout(timer);
      client.publish(TOPIC_CMD, payload, { qos: 1 }, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });
}
