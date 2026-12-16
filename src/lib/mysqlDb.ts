import crypto from "node:crypto";
import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";
import type {
  IncidentLog,
  NrfGpsLog,
  TrackerNode,
  VisitorHistoryRecord,
  ZoneRiskLevel,
} from "./types";
import {
  INITIAL_CHECKED_OUT,
  INITIAL_LOGS,
  INITIAL_NODES,
} from "./localStore";

const globalForMysql = globalThis as unknown as {
  __smartVisitorPool?: Pool;
  __smartVisitorSchemaReady?: Promise<void>;
  __smartVisitorNrfTableReady?: Promise<void>;
};

function getPool(): Pool {
  if (!globalForMysql.__smartVisitorPool) {
    globalForMysql.__smartVisitorPool = mysql.createPool({
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD ?? "",
      database: process.env.DB_NAME || "smartvisitor",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: "utf8mb4",
    });
  }
  return globalForMysql.__smartVisitorPool;
}

const ZONE_ID_BY_RISK: Record<ZoneRiskLevel, string> = {
  SAFE: "ZONE_SAFE_01",
  BUFFER: "ZONE_BUFFER_02",
  RESTRICTED: "ZONE_CORE_03",
};

function padUnit(unitId: number): string {
  return unitId < 10 ? `0${unitId}` : String(unitId);
}

async function createTablesIfNeeded(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tracker_nodes (
      unit_id SMALLINT PRIMARY KEY,
      hardware_mac VARCHAR(17) NOT NULL UNIQUE,
      aes_gcm_key VARBINARY(64) NOT NULL,
      battery_capacity_mah INT NOT NULL DEFAULT 1200,
      current_voltage_mv INT NOT NULL DEFAULT 4200,
      current_battery_pct INT NOT NULL DEFAULT 100,
      current_pdr DECIMAL(5, 2) NOT NULL DEFAULT 100.00,
      last_rssi INT NOT NULL DEFAULT -90,
      last_snr DECIMAL(4, 1) NOT NULL DEFAULT 8.0,
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS geofence_zones (
      id VARCHAR(32) PRIMARY KEY,
      zone_name VARCHAR(100) NOT NULL,
      risk_level ENUM('SAFE', 'BUFFER', 'RESTRICTED') NOT NULL,
      border_color VARCHAR(16) NOT NULL,
      fill_color VARCHAR(16) NOT NULL,
      description TEXT,
      polygon_coords LONGTEXT NOT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS visitors (
      id CHAR(36) PRIMARY KEY,
      full_name VARCHAR(120) NOT NULL,
      node_label VARCHAR(120) NULL,
      identity_card_number VARCHAR(32) NOT NULL DEFAULT '-',
      phone_number VARCHAR(20) NOT NULL,
      emergency_contact VARCHAR(20) NOT NULL DEFAULT '-',
      rfid_uid VARCHAR(32) NOT NULL,
      assigned_tracker_id SMALLINT NULL,
      status ENUM('REGISTERED', 'CHECKED_IN', 'IN_FOREST', 'CHECKED_OUT', 'EMERGENCY_SOS') NOT NULL DEFAULT 'REGISTERED',
      check_in_label VARCHAR(32) NULL,
      check_out_label VARCHAR(32) NULL,
      check_in_time DATETIME NULL,
      check_out_time DATETIME NULL,
      duration_label VARCHAR(32) NULL,
      distance_meters DOUBLE NOT NULL DEFAULT 0,
      last_zone ENUM('SAFE', 'BUFFER', 'RESTRICTED') NOT NULL DEFAULT 'SAFE',
      last_lat DECIMAL(10, 7) NULL,
      last_lng DECIMAL(10, 7) NULL,
      last_ping VARCHAR(64) NULL,
      sequence_number BIGINT NOT NULL DEFAULT 1,
      raw_payload_hex VARCHAR(40) NULL,
      route_index INT NULL,
      trail_json LONGTEXT NULL,
      speed_kmh DECIMAL(5, 2) NOT NULL DEFAULT 0,
      is_simulating TINYINT(1) NOT NULL DEFAULT 0,
      notes TEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_visitors_rfid (rfid_uid),
      INDEX idx_visitors_status (status),
      CONSTRAINT fk_visitors_tracker
        FOREIGN KEY (assigned_tracker_id) REFERENCES tracker_nodes(unit_id)
        ON DELETE SET NULL ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS telemetry_logs (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      unit_id SMALLINT NOT NULL,
      visitor_id CHAR(36) NULL,
      sequence_number BIGINT NOT NULL,
      raw_payload_hex VARCHAR(40) NULL,
      latitude DECIMAL(10, 7) NOT NULL,
      longitude DECIMAL(10, 7) NOT NULL,
      battery_mv INT NOT NULL,
      battery_pct INT NOT NULL,
      status_sos TINYINT(1) NOT NULL DEFAULT 0,
      rssi_dbm INT NOT NULL,
      snr_db DECIMAL(4, 1) NOT NULL,
      current_zone_id VARCHAR(32) NULL,
      recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_telemetry_unit_time (unit_id, recorded_at),
      CONSTRAINT fk_telemetry_tracker
        FOREIGN KEY (unit_id) REFERENCES tracker_nodes(unit_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_telemetry_visitor
        FOREIGN KEY (visitor_id) REFERENCES visitors(id)
        ON DELETE SET NULL ON UPDATE CASCADE,
      CONSTRAINT fk_telemetry_zone
        FOREIGN KEY (current_zone_id) REFERENCES geofence_zones(id)
        ON DELETE SET NULL ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS security_incidents (
      id VARCHAR(64) PRIMARY KEY,
      unit_id SMALLINT NOT NULL,
      visitor_id CHAR(36) NULL,
      incident_type ENUM('GEOFENCE_WARNING', 'ZONE_VIOLATION', 'EMERGENCY_SOS', 'LOW_BATTERY', 'SIGNAL_LOST', 'GATE_EVENT') NOT NULL DEFAULT 'GATE_EVENT',
      severity ENUM('info', 'warning', 'danger') NOT NULL DEFAULT 'info',
      time_label VARCHAR(32) NOT NULL,
      message TEXT NOT NULL,
      latitude DECIMAL(10, 7) NULL,
      longitude DECIMAL(10, 7) NULL,
      ack_transmitted TINYINT(1) NOT NULL DEFAULT 0,
      resolved TINYINT(1) NOT NULL DEFAULT 0,
      resolved_by VARCHAR(64) NULL,
      resolved_at DATETIME NULL,
      incident_notes TEXT NULL,
      created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_incidents_created (created_at),
      CONSTRAINT fk_incident_tracker
        FOREIGN KEY (unit_id) REFERENCES tracker_nodes(unit_id)
        ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT fk_incident_visitor
        FOREIGN KEY (visitor_id) REFERENCES visitors(id)
        ON DELETE SET NULL ON UPDATE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS nrf_gps_logs (
      id VARCHAR(64) PRIMARY KEY,
      unit_id SMALLINT NOT NULL,
      visitor_name VARCHAR(120) NULL,
      latitude DECIMAL(10, 7) NOT NULL,
      longitude DECIMAL(10, 7) NOT NULL,
      status_sos TINYINT(1) NOT NULL DEFAULT 0,
      sequence_number BIGINT NOT NULL DEFAULT 0,
      raw_payload TEXT NULL,
      source VARCHAR(20) NOT NULL DEFAULT 'USB_NRF',
      time_label VARCHAR(32) NOT NULL,
      recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_nrf_gps_recorded (recorded_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function seedReferenceData(pool: Pool): Promise<void> {
  await pool.query(`
    INSERT IGNORE INTO geofence_zones (id, zone_name, risk_level, border_color, fill_color, description, polygon_coords)
    VALUES
    ('ZONE_SAFE_01', 'Pusat Wisata & Trekking Edukasi Gajah (Aman)', 'SAFE', '#059669', '#10b981',
     'Area posko terpadu, pusat penjinakan gajah, dan jalur jalan kaki beraspal.',
     '[[105.7745,-4.9245],[105.7830,-4.9240],[105.7835,-4.9310],[105.7750,-4.9315],[105.7745,-4.9245]]'),
    ('ZONE_BUFFER_02', 'Area Hutan Penyangga (Wajib Pemandu)', 'BUFFER', '#d97706', '#f59e0b',
     'Jalur penjelajahan alam menengah yang mewajibkan pendampingan polisi hutan / ranger.',
     '[[105.7700,-4.9210],[105.7870,-4.9200],[105.7880,-4.9350],[105.7710,-4.9360],[105.7700,-4.9210]]'),
    ('ZONE_CORE_03', 'Zona Inti Konservasi (Dilarang Masuk - Habitat Satwa)', 'RESTRICTED', '#e11d48', '#f43f5e',
     'Kawasan rimba lebat habitat satwa kunci (Gajah Sumatera, Harimau). Peringatan darurat jika dilanggar.',
     '[[105.7705,-4.9355],[105.7885,-4.9345],[105.7900,-4.9450],[105.7690,-4.9460],[105.7705,-4.9355]]')
  `);

  const units = [1, 2, 3, 4, 5, 6, 7, 8];
  for (const unitId of units) {
    const initial = INITIAL_NODES.find((n) => n.id === unitId);
    const mac = initial?.hardwareMac ?? `00:1A:2B:3C:4D:${padUnit(unitId)}`;
    const mv = initial?.batteryMv ?? 4120;
    const pct = initial?.batteryPct ?? 96;
    const pdr = initial?.pdr ?? 99.8;
    const rssi = initial?.rssi ?? -76;
    const snr = initial?.snr ?? 10.5;
    await pool.query(
      `INSERT IGNORE INTO tracker_nodes
        (unit_id, hardware_mac, aes_gcm_key, battery_capacity_mah, current_voltage_mv, current_battery_pct, current_pdr, last_rssi, last_snr)
       VALUES (?, ?, UNHEX(?), 1200, ?, ?, ?, ?, ?)`,
      [
        unitId,
        mac,
        `${padUnit(unitId)}02030405060708090a0b0c0d0e0f10`,
        mv,
        pct,
        pdr,
        rssi,
        snr,
      ]
    );
  }
}

async function seedInitialVisitorsAndLogs(pool: Pool): Promise<void> {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS cnt FROM visitors"
  );
  if ((rows[0]?.cnt ?? 0) > 0) return;

  const visitorIdByUnit = new Map<number, string>();

  for (const node of INITIAL_NODES) {
    const visitorId = crypto.randomUUID();
    visitorIdByUnit.set(node.id, visitorId);
    const status = node.sos ? "EMERGENCY_SOS" : "IN_FOREST";

    await pool.query(
      `INSERT INTO visitors (
        id, full_name, node_label, phone_number, rfid_uid, assigned_tracker_id,
        status, check_in_label, check_in_time, distance_meters, last_zone,
        last_lat, last_lng, last_ping, sequence_number, raw_payload_hex,
        route_index, trail_json, speed_kmh, is_simulating
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        visitorId,
        node.visitorName,
        node.label,
        node.phone || "0812-0000-0000",
        node.rfidUid,
        node.id,
        status,
        node.checkInTime,
        node.distanceMeters ?? 0,
        node.zone,
        node.lat,
        node.lng,
        node.lastPing,
        node.sequenceNumber,
        node.rawPayloadHex,
        node.routeIndex ?? null,
        node.trail ? JSON.stringify(node.trail) : null,
        node.speedKmh ?? 0,
        node.isSimulating ? 1 : 0,
      ]
    );

    await pool.query(
      `INSERT INTO telemetry_logs (
        unit_id, visitor_id, sequence_number, raw_payload_hex, latitude, longitude,
        battery_mv, battery_pct, status_sos, rssi_dbm, snr_db, current_zone_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        node.id,
        visitorId,
        node.sequenceNumber,
        node.rawPayloadHex,
        node.lat,
        node.lng,
        node.batteryMv,
        node.batteryPct,
        node.sos ? 1 : 0,
        node.rssi,
        node.snr,
        ZONE_ID_BY_RISK[node.zone],
      ]
    );
  }

  for (const out of INITIAL_CHECKED_OUT) {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO visitors (
        id, full_name, phone_number, rfid_uid, assigned_tracker_id,
        status, check_in_label, check_out_label, check_in_time, check_out_time,
        duration_label, distance_meters, last_zone, last_lat, last_lng
      ) VALUES (?, ?, ?, ?, NULL, 'CHECKED_OUT', ?, ?, NOW(), NOW(), ?, ?, ?, ?, ?)`,
      [
        id,
        out.name,
        out.phone,
        out.rfidUid,
        out.checkIn,
        out.checkOut,
        out.duration ?? "Selesai",
        out.distanceMeters ?? 0,
        out.lastZone ?? "SAFE",
        out.lastLat ?? null,
        out.lastLng ?? null,
      ]
    );
  }

  // Insert oldest first so created_at ordering reflects INITIAL_LOGS order
  for (let i = INITIAL_LOGS.length - 1; i >= 0; i--) {
    const log = INITIAL_LOGS[i];
    const unitId = log.unitId ?? 1;
    const visitorId = visitorIdByUnit.get(unitId) ?? null;
    const incidentType =
      log.type === "danger"
        ? "EMERGENCY_SOS"
        : log.type === "warning"
        ? "GEOFENCE_WARNING"
        : "GATE_EVENT";

    await pool.query(
      `INSERT IGNORE INTO security_incidents (
        id, unit_id, visitor_id, incident_type, severity, time_label,
        message, latitude, longitude, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? SECOND))`,
      [
        log.id,
        unitId,
        visitorId,
        incidentType,
        log.type,
        log.time,
        log.text,
        log.lat ?? null,
        log.lng ?? null,
        i * 10,
      ]
    );
  }
}

export async function ensureDatabaseReady(): Promise<Pool> {
  const pool = getPool();
  if (!globalForMysql.__smartVisitorSchemaReady) {
    globalForMysql.__smartVisitorSchemaReady = (async () => {
      await createTablesIfNeeded(pool);
      await seedReferenceData(pool);
      await seedInitialVisitorsAndLogs(pool);
    })().catch((err) => {
      globalForMysql.__smartVisitorSchemaReady = undefined;
      throw err;
    });
  }
  await globalForMysql.__smartVisitorSchemaReady;
  if (!globalForMysql.__smartVisitorNrfTableReady) {
    globalForMysql.__smartVisitorNrfTableReady = pool
      .query(`
        CREATE TABLE IF NOT EXISTS nrf_gps_logs (
          id VARCHAR(64) PRIMARY KEY,
          unit_id SMALLINT NOT NULL,
          visitor_name VARCHAR(120) NULL,
          latitude DECIMAL(10, 7) NOT NULL,
          longitude DECIMAL(10, 7) NOT NULL,
          status_sos TINYINT(1) NOT NULL DEFAULT 0,
          sequence_number BIGINT NOT NULL DEFAULT 0,
          raw_payload TEXT NULL,
          source VARCHAR(20) NOT NULL DEFAULT 'USB_NRF',
          time_label VARCHAR(32) NOT NULL,
          recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_nrf_gps_recorded (recorded_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `)
      .then(() => undefined)
      .catch((err) => {
        globalForMysql.__smartVisitorNrfTableReady = undefined;
        throw err;
      });
  }
  await globalForMysql.__smartVisitorNrfTableReady;
  return pool;
}

async function ensureTrackerExists(pool: Pool, node: TrackerNode): Promise<void> {
  await pool.query(
    `INSERT INTO tracker_nodes
      (unit_id, hardware_mac, aes_gcm_key, battery_capacity_mah, current_voltage_mv, current_battery_pct, current_pdr, last_rssi, last_snr)
     VALUES (?, ?, UNHEX(?), 1200, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       current_voltage_mv = VALUES(current_voltage_mv),
       current_battery_pct = VALUES(current_battery_pct),
       current_pdr = VALUES(current_pdr),
       last_rssi = VALUES(last_rssi),
       last_snr = VALUES(last_snr),
       is_active = 1`,
    [
      node.id,
      node.hardwareMac || `00:1A:2B:3C:4D:${padUnit(node.id)}`,
      `${padUnit(node.id)}02030405060708090a0b0c0d0e0f10`,
      node.batteryMv,
      node.batteryPct,
      node.pdr,
      node.rssi,
      node.snr,
    ]
  );
}

export async function getDashboardState(): Promise<{
  nodes: TrackerNode[];
  checkedOutVisitors: VisitorHistoryRecord[];
  incidentLogs: IncidentLog[];
  nrfGpsLogs: NrfGpsLog[];
}> {
  const pool = await ensureDatabaseReady();

  const [activeRows] = await pool.query<RowDataPacket[]>(`
    SELECT
      v.assigned_tracker_id AS unit_id,
      v.full_name,
      v.node_label,
      v.phone_number,
      v.rfid_uid,
      v.status,
      v.check_in_label,
      v.distance_meters,
      v.last_zone,
      v.last_lat,
      v.last_lng,
      v.last_ping,
      v.sequence_number,
      v.raw_payload_hex,
      v.route_index,
      v.trail_json,
      v.speed_kmh,
      v.is_simulating,
      t.hardware_mac,
      t.current_battery_pct,
      t.current_voltage_mv,
      t.last_rssi,
      t.last_snr,
      t.current_pdr
    FROM visitors v
    INNER JOIN tracker_nodes t ON t.unit_id = v.assigned_tracker_id
    WHERE v.status IN ('CHECKED_IN', 'IN_FOREST', 'EMERGENCY_SOS')
    ORDER BY v.assigned_tracker_id ASC
  `);

  const nodes: TrackerNode[] = activeRows.map((row) => {
    let trail: [number, number][] | undefined;
    if (typeof row.trail_json === "string" && row.trail_json.length > 0) {
      try {
        trail = JSON.parse(row.trail_json) as [number, number][];
      } catch {
        trail = undefined;
      }
    }

    const unitId = Number(row.unit_id);
    return {
      id: unitId,
      label: row.node_label || `ID-${padUnit(unitId)} (${row.full_name})`,
      visitorName: row.full_name,
      phone: row.phone_number,
      rfidUid: row.rfid_uid,
      hardwareMac: row.hardware_mac,
      checkInTime: row.check_in_label || "08:00 WIB",
      lat: Number(row.last_lat ?? -5.1212),
      lng: Number(row.last_lng ?? 105.7418),
      batteryPct: Number(row.current_battery_pct ?? 95),
      batteryMv: Number(row.current_voltage_mv ?? 4100),
      rssi: Number(row.last_rssi ?? -80),
      snr: Number(row.last_snr ?? 9.5),
      pdr: Number(row.current_pdr ?? 99.5),
      sos: row.status === "EMERGENCY_SOS",
      zone: (row.last_zone as ZoneRiskLevel) || "SAFE",
      lastPing: row.last_ping || "Aktif",
      sequenceNumber: Number(row.sequence_number ?? 1),
      rawPayloadHex: row.raw_payload_hex || `${padUnit(unitId)}03A84B0F2A`,
      isSimulating: Boolean(row.is_simulating),
      routeIndex: row.route_index !== null ? Number(row.route_index) : undefined,
      trail,
      distanceMeters: Number(row.distance_meters ?? 0),
      speedKmh: Number(row.speed_kmh ?? 0),
    };
  });

  const [historyRows] = await pool.query<RowDataPacket[]>(`
    SELECT
      id,
      full_name,
      phone_number,
      rfid_uid,
      check_in_label,
      check_out_label,
      duration_label,
      distance_meters,
      last_zone,
      last_lat,
      last_lng
    FROM visitors
    WHERE status = 'CHECKED_OUT'
    ORDER BY COALESCE(check_out_time, updated_at) DESC
    LIMIT 100
  `);

  const checkedOutVisitors: VisitorHistoryRecord[] = historyRows.map((row) => ({
    id: row.id,
    name: row.full_name,
    phone: row.phone_number,
    rfidUid: row.rfid_uid,
    trackerId: null,
    checkIn: row.check_in_label || "-",
    checkOut: row.check_out_label || "-",
    status: "CHECKED_OUT",
    duration: row.duration_label || "Selesai",
    distanceMeters: Number(row.distance_meters ?? 0),
    lastZone: (row.last_zone as ZoneRiskLevel) || "SAFE",
    lastLat: row.last_lat !== null ? Number(row.last_lat) : undefined,
    lastLng: row.last_lng !== null ? Number(row.last_lng) : undefined,
  }));

  const [incidentRows] = await pool.query<RowDataPacket[]>(`
    SELECT
      id,
      unit_id,
      severity,
      time_label,
      message,
      latitude,
      longitude
    FROM security_incidents
    ORDER BY created_at DESC
    LIMIT 100
  `);

  const incidentLogs: IncidentLog[] = incidentRows.map((row) => ({
    id: row.id,
    time: row.time_label,
    text: row.message,
    type: (row.severity as IncidentLog["type"]) || "info",
    unitId: row.unit_id !== null ? Number(row.unit_id) : undefined,
    lat: row.latitude !== null ? Number(row.latitude) : undefined,
    lng: row.longitude !== null ? Number(row.longitude) : undefined,
  }));

  const [nrfRows] = await pool.query<RowDataPacket[]>(`
    SELECT
      id,
      unit_id,
      visitor_name,
      latitude,
      longitude,
      status_sos,
      sequence_number,
      raw_payload,
      source,
      time_label,
      UNIX_TIMESTAMP(recorded_at) * 1000 AS recorded_at_ms
    FROM nrf_gps_logs
    ORDER BY recorded_at DESC
    LIMIT 100
  `);

  const nrfGpsLogs: NrfGpsLog[] = nrfRows.map((row) => ({
    id: row.id,
    trackerId: Number(row.unit_id),
    visitorName: row.visitor_name ?? undefined,
    lat: Number(row.latitude),
    lng: Number(row.longitude),
    sos: Boolean(row.status_sos),
    seq: Number(row.sequence_number ?? 0),
    rawPayload: row.raw_payload ?? undefined,
    source: row.source === "MQTT_NRF" ? "MQTT_NRF" : "USB_NRF",
    recordedAt: row.time_label,
    recordedAtMs: Number(row.recorded_at_ms ?? 0),
  }));

  return { nodes, checkedOutVisitors, incidentLogs, nrfGpsLogs };
}

export async function insertNrfGpsLogDb(log: NrfGpsLog): Promise<void> {
  const pool = await ensureDatabaseReady();
  await pool.query(
    `INSERT IGNORE INTO nrf_gps_logs (
      id, unit_id, visitor_name, latitude, longitude, status_sos, sequence_number, raw_payload, source, time_label
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      log.id,
      log.trackerId,
      log.visitorName ?? null,
      log.lat,
      log.lng,
      log.sos ? 1 : 0,
      log.seq,
      log.rawPayload ?? null,
      log.source,
      log.recordedAt,
    ]
  );
}

export async function getNrfGpsLogsDb(limit = 100): Promise<NrfGpsLog[]> {
  const pool = await ensureDatabaseReady();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT
      id,
      unit_id,
      visitor_name,
      latitude,
      longitude,
      status_sos,
      sequence_number,
      raw_payload,
      source,
      time_label,
      UNIX_TIMESTAMP(recorded_at) * 1000 AS recorded_at_ms
    FROM nrf_gps_logs
    ORDER BY recorded_at DESC
    LIMIT ?`,
    [limit]
  );

  return rows.map((row) => ({
    id: row.id,
    trackerId: Number(row.unit_id),
    visitorName: row.visitor_name ?? undefined,
    lat: Number(row.latitude),
    lng: Number(row.longitude),
    sos: Boolean(row.status_sos),
    seq: Number(row.sequence_number ?? 0),
    rawPayload: row.raw_payload ?? undefined,
    source: row.source === "MQTT_NRF" ? "MQTT_NRF" : "USB_NRF",
    recordedAt: row.time_label,
    recordedAtMs: Number(row.recorded_at_ms ?? 0),
  }));
}

export async function checkInVisitorDb(
  node: TrackerNode,
  log: IncidentLog
): Promise<void> {
  const pool = await ensureDatabaseReady();
  await ensureTrackerExists(pool, node);

  // Release any previous active session bound to the same tracker unit
  await pool.query(
    `UPDATE visitors
     SET status = 'CHECKED_OUT', assigned_tracker_id = NULL, check_out_time = NOW()
     WHERE assigned_tracker_id = ? AND status IN ('CHECKED_IN', 'IN_FOREST', 'EMERGENCY_SOS')`,
    [node.id]
  );

  const visitorId = crypto.randomUUID();
  await pool.query(
    `INSERT INTO visitors (
      id, full_name, node_label, phone_number, rfid_uid, assigned_tracker_id,
      status, check_in_label, check_in_time, distance_meters, last_zone,
      last_lat, last_lng, last_ping, sequence_number, raw_payload_hex,
      route_index, trail_json, speed_kmh, is_simulating
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      visitorId,
      node.visitorName,
      node.label,
      node.phone || "0812-0000-0000",
      node.rfidUid,
      node.id,
      node.sos ? "EMERGENCY_SOS" : "IN_FOREST",
      node.checkInTime,
      node.distanceMeters ?? 0,
      node.zone,
      node.lat,
      node.lng,
      node.lastPing,
      node.sequenceNumber,
      node.rawPayloadHex,
      node.routeIndex ?? 0,
      node.trail ? JSON.stringify(node.trail) : null,
      node.speedKmh ?? 0,
      node.isSimulating ? 1 : 0,
    ]
  );

  await pool.query(
    `INSERT INTO telemetry_logs (
      unit_id, visitor_id, sequence_number, raw_payload_hex, latitude, longitude,
      battery_mv, battery_pct, status_sos, rssi_dbm, snr_db, current_zone_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      node.id,
      visitorId,
      node.sequenceNumber,
      node.rawPayloadHex,
      node.lat,
      node.lng,
      node.batteryMv,
      node.batteryPct,
      node.sos ? 1 : 0,
      node.rssi,
      node.snr,
      ZONE_ID_BY_RISK[node.zone],
    ]
  );

  await pool.query(
    `INSERT IGNORE INTO security_incidents (
      id, unit_id, visitor_id, incident_type, severity, time_label, message, latitude, longitude
    ) VALUES (?, ?, ?, 'GATE_EVENT', ?, ?, ?, ?, ?)`,
    [
      log.id,
      node.id,
      visitorId,
      log.type,
      log.time,
      log.text,
      log.lat ?? node.lat,
      log.lng ?? node.lng,
    ]
  );
}

export async function checkOutVisitorDb(
  trackerId: number,
  historyItem: VisitorHistoryRecord,
  log: IncidentLog
): Promise<void> {
  const pool = await ensureDatabaseReady();

  const [existing] = await pool.query<RowDataPacket[]>(
    `SELECT id FROM visitors
     WHERE assigned_tracker_id = ? AND status IN ('CHECKED_IN', 'IN_FOREST', 'EMERGENCY_SOS')
     LIMIT 1`,
    [trackerId]
  );
  const visitorId = (existing[0]?.id as string | undefined) ?? null;

  if (visitorId) {
    await pool.query(
      `UPDATE visitors
       SET status = 'CHECKED_OUT',
           assigned_tracker_id = NULL,
           check_out_label = ?,
           check_out_time = NOW(),
           duration_label = ?,
           distance_meters = ?,
           last_zone = ?,
           last_lat = ?,
           last_lng = ?,
           is_simulating = 0,
           speed_kmh = 0
       WHERE id = ?`,
      [
        historyItem.checkOut,
        historyItem.duration ?? "Selesai",
        historyItem.distanceMeters ?? 0,
        historyItem.lastZone ?? "SAFE",
        historyItem.lastLat ?? null,
        historyItem.lastLng ?? null,
        visitorId,
      ]
    );
  } else {
    await pool.query(
      `INSERT INTO visitors (
        id, full_name, phone_number, rfid_uid, assigned_tracker_id,
        status, check_in_label, check_out_label, check_in_time, check_out_time,
        duration_label, distance_meters, last_zone, last_lat, last_lng
      ) VALUES (?, ?, ?, ?, NULL, 'CHECKED_OUT', ?, ?, NOW(), NOW(), ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        historyItem.name,
        historyItem.phone,
        historyItem.rfidUid,
        historyItem.checkIn,
        historyItem.checkOut,
        historyItem.duration ?? "Selesai",
        historyItem.distanceMeters ?? 0,
        historyItem.lastZone ?? "SAFE",
        historyItem.lastLat ?? null,
        historyItem.lastLng ?? null,
      ]
    );
  }

  await pool.query(
    `INSERT IGNORE INTO security_incidents (
      id, unit_id, visitor_id, incident_type, severity, time_label, message, latitude, longitude
    ) VALUES (?, ?, ?, 'GATE_EVENT', ?, ?, ?, ?, ?)`,
    [
      log.id,
      trackerId,
      visitorId,
      log.type,
      log.time,
      log.text,
      log.lat ?? historyItem.lastLat ?? null,
      log.lng ?? historyItem.lastLng ?? null,
    ]
  );
}

export async function recordIncidentAndUpdateNodeDb(
  node: TrackerNode,
  log: IncidentLog
): Promise<void> {
  const pool = await ensureDatabaseReady();
  await ensureTrackerExists(pool, node);

  const [existing] = await pool.query<RowDataPacket[]>(
    `SELECT id FROM visitors
     WHERE assigned_tracker_id = ? AND status IN ('CHECKED_IN', 'IN_FOREST', 'EMERGENCY_SOS')
     LIMIT 1`,
    [node.id]
  );
  const visitorId = (existing[0]?.id as string | undefined) ?? null;

  if (visitorId) {
    await pool.query(
      `UPDATE visitors
       SET status = ?, last_zone = ?, last_lat = ?, last_lng = ?
       WHERE id = ?`,
      [
        node.sos ? "EMERGENCY_SOS" : "IN_FOREST",
        node.zone,
        node.lat,
        node.lng,
        visitorId,
      ]
    );
  }

  const incidentType = node.sos
    ? "EMERGENCY_SOS"
    : node.zone === "RESTRICTED"
    ? "ZONE_VIOLATION"
    : node.zone === "BUFFER"
    ? "GEOFENCE_WARNING"
    : "GATE_EVENT";

  await pool.query(
    `INSERT IGNORE INTO security_incidents (
      id, unit_id, visitor_id, incident_type, severity, time_label, message, latitude, longitude
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      log.id,
      node.id,
      visitorId,
      incidentType,
      log.type,
      log.time,
      log.text,
      log.lat ?? node.lat,
      log.lng ?? node.lng,
    ]
  );
}

export async function syncTelemetryBatchDb(
  nodes: TrackerNode[],
  appendLogs: boolean
): Promise<void> {
  if (nodes.length === 0) return;
  const pool = await ensureDatabaseReady();

  for (const node of nodes) {
    await pool.query(
      `UPDATE tracker_nodes
       SET current_voltage_mv = ?, current_battery_pct = ?, last_rssi = ?, last_snr = ?, current_pdr = ?
       WHERE unit_id = ?`,
      [
        node.batteryMv,
        node.batteryPct,
        node.rssi,
        node.snr,
        node.pdr,
        node.id,
      ]
    );

    const [existing] = await pool.query<RowDataPacket[]>(
      `SELECT id FROM visitors
       WHERE assigned_tracker_id = ? AND status IN ('CHECKED_IN', 'IN_FOREST', 'EMERGENCY_SOS')
       LIMIT 1`,
      [node.id]
    );
    const visitorId = (existing[0]?.id as string | undefined) ?? null;

    if (visitorId) {
      await pool.query(
        `UPDATE visitors
         SET status = ?,
             distance_meters = ?,
             last_zone = ?,
             last_lat = ?,
             last_lng = ?,
             last_ping = ?,
             sequence_number = ?,
             route_index = ?,
             trail_json = ?,
             speed_kmh = ?,
             is_simulating = ?
         WHERE id = ?`,
        [
          node.sos ? "EMERGENCY_SOS" : "IN_FOREST",
          node.distanceMeters ?? 0,
          node.zone,
          node.lat,
          node.lng,
          node.lastPing,
          node.sequenceNumber,
          node.routeIndex ?? null,
          node.trail ? JSON.stringify(node.trail) : null,
          node.speedKmh ?? 0,
          node.isSimulating ? 1 : 0,
          visitorId,
        ]
      );

      if (appendLogs) {
        await pool.query(
          `INSERT INTO telemetry_logs (
            unit_id, visitor_id, sequence_number, raw_payload_hex, latitude, longitude,
            battery_mv, battery_pct, status_sos, rssi_dbm, snr_db, current_zone_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            node.id,
            visitorId,
            node.sequenceNumber,
            node.rawPayloadHex,
            node.lat,
            node.lng,
            node.batteryMv,
            node.batteryPct,
            node.sos ? 1 : 0,
            node.rssi,
            node.snr,
            ZONE_ID_BY_RISK[node.zone],
          ]
        );
      }
    }
  }
}

export async function resetDemoDatabase(): Promise<{
  nodes: TrackerNode[];
  checkedOutVisitors: VisitorHistoryRecord[];
  incidentLogs: IncidentLog[];
  nrfGpsLogs: NrfGpsLog[];
}> {
  const pool = await ensureDatabaseReady();
  await pool.query("DELETE FROM nrf_gps_logs");
  await pool.query("DELETE FROM telemetry_logs");
  await pool.query("DELETE FROM security_incidents");
  await pool.query("DELETE FROM visitors");
  await seedReferenceData(pool);
  await seedInitialVisitorsAndLogs(pool);
  return getDashboardState();
}
