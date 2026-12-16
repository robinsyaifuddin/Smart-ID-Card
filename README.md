# Smart Visitor ID (`Smart-ID-Card`)

Sistem pemantauan posisi pengunjung, manajemen akses gerbang berbasis RFID, dan peringatan darurat (SOS) secara *real-time* untuk kawasan konservasi (**Taman Nasional Way Kambas / Pusat Latihan Gajah**).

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
│   ├── instrumentation.ts         # Auto-start MQTT Worker saat Next.js server aktif
│   ├── app/
│   │   ├── page.tsx               # Halaman utama Dashboard
│   │   └── api/                   # REST API (dashboard, nrf-logs, buzzer, telemetry, visitors, incidents)
│   ├── components/
│   │   ├── DashboardClient.tsx    # Orkestrator state, Web Serial RDM6300, & polling real-time
│   │   ├── MapViewer.tsx          # Peta GIS interaktif & Geofencing zona (Leaflet)
│   │   ├── HardwareManager.tsx    # Spesifikasi perangkat keras & konfigurasi radio
│   │   ├── RegistrationManager.tsx# Registrasi pengunjung & pairing kartu RFID
│   │   ├── IncidentLogFeed.tsx    # Feed log insiden & alert SOS
│   │   ├── AnalyticsReport.tsx    # Analitik kunjungan & ekspor laporan
│   │   └── ExcelDataTable.tsx     # Tabel data riwayat pengunjung
│   └── lib/
│       ├── mysqlDb.ts             # Query & inisialisasi tabel MySQL
│       ├── mqttWorker.ts          # Subscriber MQTT (tracker, sos, rfid) & publisher buzzer
│       ├── exportXlsx.ts          # Ekspor laporan ke format Excel (.xlsx)
│       └── types.ts               # Definisi tipe TypeScript
├── public/                        # Asset & GeoJSON zonasi Way Kambas / PLG
└── mqtt-bridge.mjs                # Standalone MQTT bridge opsional
```

---

## Komponen & Spesifikasi Perangkat Keras

Dokumentasi ini mencakup **dua acuan**: spesifikasi **Implementasi Prototipe Aktual** (yang berjalan pada firmware ESP32 & dashboard terbaru) serta spesifikasi **Desain Laporan / Proposal** (Tabel L2 & L3).

### 1. Implementasi Prototipe Aktual (`tracker_esp32` & `gateway_esp32`)

Prototipe saat ini menggunakan modul radio **nRF24L01+ (2.4 GHz)** dengan struktur paket biner `14-byte` (`TrackerPacket`) untuk transmisi telemetri setiap 2 detik.

#### Konfigurasi Radio nRF24L01+

| Parameter | Nilai Aktual |
| :--- | :--- |
| **Frekuensi & Channel** | 2.4 GHz ISM (Channel 108 / 2.508 GHz) |
| **Data Rate** | 1 Mbps (`RF24_1MBPS`) |
| **Power Amplifier (PA)** | `RF24_PA_LOW` / `RF24_PA_MIN` |
| **Alamat Pipe (TX / RX)** | `"SVTR1"` (Tracker → Gate) / `"TRK01"` (Gate → Tracker) |
| **Interval Transmisi** | 2000 ms (2 detik) |
| **Struktur Paket** | 14-byte Packed Struct (`trackerId`, `lat`, `lng`, `sos`, `seq`) |
| **Auto-ACK** | Nonaktif (`setAutoAck(false)`) |

#### Matriks Alokasi Pinout ESP32 (Aktual)

| Komponen / Fungsi | Peran | Pin ESP32 |
| :--- | :--- | :--- |
| **nRF24L01+ SPI Bus (VSPI)** | Tracker & Gateway | `GPIO 18 (SCK)`, `GPIO 19 (MISO)`, `GPIO 23 (MOSI)` |
| **nRF24L01+ Control (CE / CSN)** | Tracker & Gateway | `GPIO 4 (CE)`, `GPIO 5 (CSN)` |
| **GPS u-blox NEO-6M / 7M / 8M** | Tracker | `UART2` (`GPIO 16 RX`, `GPIO 17 TX`, 9600 bps) |
| **Tombol Darurat SOS** | Tracker | `GPIO 13` (`INPUT_PULLUP` ke GND) |
| **RFID RDM6300 (125 kHz)** | Gateway | `UART2` (`GPIO 16 RX`, 9600 bps) |
| **Buzzer Peringatan** | Gateway | `GPIO 25` (Digital Output) |
| **LED Indikator Scan & SOS** | Gateway | `GPIO 26` (Digital Output) |

---

### 2. Spesifikasi Desain Laporan / Proposal (Target LoRa SX1262)

Sesuai dokumen laporan/proposal penelitian (**Tabel L2 & Tabel L3**), arsitektur target untuk jangkauan luas area hutan konservasi menggunakan modul **LoRa SX1262** dengan tambahan aktuator *haptic* dan monitoring baterai:

#### Konfigurasi Radio LoRa SX1262 (Tabel L3 Proposal)

| Parameter | Nilai Spesifikasi |
| :--- | :--- |
| **Frekuensi Operasional** | 921,5 MHz (Kepmen No. 5/2024) |
| **Spreading Factor (SF)** | `SF9` (Jangkauan & Time on Air Optimal) |
| **Lebar Pita (Bandwidth)** | 125 kHz |
| **Coding Rate (CR)** | 4/5 |
| **Sync Word (Privat)** | `0x12` (Jaringan Privat TNWK) |
| **Time on Air (ToA)** | ~185 ms per paket 20-byte |
| **Enkripsi & Autentikasi** | AES-128-GCM + 32-bit Tag |

#### Matriks Alokasi Pinout ESP32 (Tabel L2 Proposal)

| Komponen | Alokasi Pin ESP32 |
| :--- | :--- |
| **GPS u-blox NEO-6M** | `UART2` (`GPIO 16 RX` / `GPIO 17 TX`) |
| **LoRa SX1262 SPI Bus** | `GPIO 18 (SCK)`, `GPIO 19 (MISO)`, `GPIO 23 (MOSI)` |
| **LoRa Control (NSS / RST / DIO1)** | `GPIO 5 (NSS)`, `GPIO 14 (RST)`, `GPIO 2 (DIO1)` |
| **Tombol Darurat SOS** | `GPIO 13` (Falling Interrupt) |
| **Buzzer Peringatan Fisik** | `GPIO 25` (PWM Driver) |
| **Motor Getar Haptic Kalung** | `GPIO 26` (Gate Drive ACK Feedback) |
| **Sensor Baterai ADC** | `GPIO 34` (`ADC1_CH6` Divider) |

---

## Fitur Utama Dashboard

1. **Peta GIS & Geofencing Interaktif**: Visualisasi posisi pengunjung secara *real-time* di atas peta zona resmi Way Kambas & PLG (GeoJSON) menggunakan Leaflet.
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
   Pastikan service MySQL sudah berjalan di port `3306` dan database sudah terkonfigurasi sesuai `.env.local`.

2. **Instal Dependensi & Jalankan Dev Server**
   ```bash
   npm install
   npm run dev
   ```
   Jika mengalami cache error atau halaman gagal dimuat setelah perubahan kode, jalankan:
   ```bash
   npm run dev:clean
   ```

3. **Buka di Browser**  
   Akses **`http://127.0.0.1:5173`** (pastikan terminal `npm run dev` tetap terbuka selama aplikasi digunakan).
