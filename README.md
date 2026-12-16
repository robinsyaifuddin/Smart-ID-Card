# Smart Visitor ID (`Smart-ID-Card`)

Sistem monitoring keselamatan pengunjung wilayah konservasi berbasis IoT untuk pemantauan posisi *real-time*, manajemen akses gerbang RFID, dan peringatan darurat (SOS).

---

## Arsitektur Sistem

```mermaid
flowchart LR
    A["Tracker Pengunjung<br/>ESP32 + GPS NEO-6M + SOS + nRF24L01+"] -->|Radio 2.4 GHz / Pipe SVTR1| B["Gate Station<br/>ESP32 + nRF24L01+ + RFID RDM6300 + Buzzer/LED"]
    B -->|USB Web Serial / MQTT| C["Dashboard Web<br/>Next.js 16 + Leaflet GIS"]
    C <-->|Simpan & Sinkronisasi| D["Database MySQL<br/>(Port 3306)"]
```

---

## Struktur Aplikasi Web (`smart-visitor-app`)

```text
smart-visitor-app/
├── src/
│   ├── instrumentation.ts          # Auto-start MQTT Worker saat Next.js server aktif
│   ├── app/
│   │   ├── page.tsx                # Halaman utama Dashboard
│   │   └── api/                    # REST API (dashboard, nrf-logs, buzzer, telemetry, visitors, incidents)
│   ├── components/
│   │   ├── DashboardClient.tsx     # Orkestrator state, Web Serial RDM6300, & polling real-time
│   │   ├── MapViewer.tsx           # Peta GIS interaktif & Geofencing zona konservasi (Leaflet)
│   │   ├── HardwareManager.tsx     # Spesifikasi perangkat keras & konfigurasi radio nRF24L01+
│   │   ├── RegistrationManager.tsx # Registrasi pengunjung & pairing kartu RFID
│   │   ├── IncidentLogFeed.tsx     # Feed log insiden & alert SOS
│   │   ├── AnalyticsReport.tsx     # Analitik kunjungan & ekspor laporan
│   │   └── ExcelDataTable.tsx      # Tabel data riwayat pengunjung
│   └── lib/
│       ├── mysqlDb.ts              # Query & inisialisasi tabel MySQL
│       ├── mqttWorker.ts           # Subscriber MQTT (tracker, sos, rfid) & publisher buzzer
│       ├── exportXlsx.ts           # Ekspor laporan ke format Excel (.xlsx)
│       └── types.ts                # Definisi tipe TypeScript
├── public/                         # Asset statis & data GeoJSON zona konservasi
└── mqtt-bridge.mjs                 # Standalone MQTT bridge opsional
```

---

## Spesifikasi Perangkat Keras & Konfigurasi Radio nRF24L01+

Seluruh komunikasi nirkabel antara **Tracker Pengunjung** dan **Gate Station** menggunakan modul radio **nRF24L01+ (2.4 GHz)** dengan struktur paket biner `14-byte` (`TrackerPacket`).

### Konfigurasi Radio nRF24L01+ (2.4 GHz)

| Parameter | Nilai Aktual pada Firmware |
| :--- | :--- |
| **Frekuensi & Channel** | 2.4 GHz ISM (Channel 108 / 2.508 GHz) |
| **Data Rate** | 1 Mbps (`RF24_1MBPS`) |
| **Power Amplifier (PA)** | `RF24_PA_LOW` / `RF24_PA_MIN` |
| **Alamat Pipe (TX / RX)** | `"SVTR1"` (Tracker → Gate) / `"TRK01"` (Gate → Tracker) |
| **Interval Transmisi** | 2000 ms (2 detik) |
| **Struktur Paket** | 14-byte Packed Struct (`trackerId`, `lat`, `lng`, `sos`, `seq`) |
| **Auto-ACK** | Nonaktif (`setAutoAck(false)`) |

### Matriks Alokasi Pinout ESP32 (Aktual)

| Komponen / Fungsi | Perangkat | Pin ESP32 |
| :--- | :--- | :--- |
| **nRF24L01+ SPI Bus (VSPI)** | Tracker & Gateway | `GPIO 18 (SCK)`, `GPIO 19 (MISO)`, `GPIO 23 (MOSI)` |
| **nRF24L01+ Control (CE / CSN)** | Tracker & Gateway | `GPIO 4 (CE)`, `GPIO 5 (CSN)` |
| **GPS u-blox NEO-6M / 7M / 8M** | Tracker | `UART2` (`GPIO 16 RX`, `GPIO 17 TX`, 9600 bps) |
| **Tombol Darurat SOS** | Tracker | `GPIO 13` (`INPUT_PULLUP` ke GND) |
| **RFID RDM6300 (125 kHz)** | Gateway | `UART2` (`GPIO 16 RX`, 9600 bps) |
| **Buzzer Peringatan** | Gateway | `GPIO 25` (Digital Output) |
| **LED Indikator Scan & SOS** | Gateway | `GPIO 26` (Digital Output) |

---

## Fitur Utama Dashboard

1. **Peta GIS & Geofencing Interaktif**: Visualisasi posisi pengunjung secara *real-time* di atas peta zona konservasi (GeoJSON) menggunakan Leaflet.
2. **Registrasi & Gerbang RFID**: Proses *Check-In* dan *Check-Out* otomatis menggunakan pembaca RFID RDM6300 via **Web Serial API** (USB langsung ke browser) maupun jalur **MQTT**.
3. **Monitoring Telemetri & Alert SOS**: Pemantauan status unit tracker, nomor sekuens paket, dan notifikasi darurat ketika tombol SOS ditekan atau pengunjung keluar batas zona aman.
4. **Kontrol Buzzer & Log Insiden**: Mengirim perintah buzzer ke gerbang/tracker serta mencatat riwayat kejadian dan data kunjungan.
5. **Ekspor Laporan Excel (`.xlsx`)**: Mengunduh rekap data kunjungan dan log insiden langsung dari dashboard.

---

## Cara Menjalankan Aplikasi Web

### Prasyarat
- **Node.js** v18+ (disarankan v20+)
- **MySQL Server** aktif di `127.0.0.1:3306` (misalnya via XAMPP atau Laragon)

### Langkah Menjalankan

1. **Siapkan Database MySQL**  
   Pastikan service MySQL sudah berjalan di port `3306` dan konfigurasi koneksi pada `.env.local` sudah sesuai.

2. **Instal Dependensi & Jalankan Dev Server**
   ```bash
   npm install
   npm run dev
   ```
   Jika mengalami *stale cache* setelah perubahan kode, jalankan:
   ```bash
   npm run dev:clean
   ```

3. **Buka di Browser**  
   Akses **`http://127.0.0.1:5173`** (pastikan terminal `npm run dev` tetap terbuka selama aplikasi digunakan).
