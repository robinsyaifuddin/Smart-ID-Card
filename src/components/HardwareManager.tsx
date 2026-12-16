import React, { memo } from "react";
import { Cpu, Radio } from "lucide-react";

const HardwareManager = memo(function HardwareManager() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-slate-900 tracking-tight">Spesifikasi Perangkat Keras &amp; Konfigurasi Radio nRF24L01+</h2>
        <p className="text-xs text-slate-500 font-normal mt-0.5">
          Parameter radio 2.4 GHz aktual pada firmware, matriks pinout ESP32 (Tracker &amp; Gate Station), dan struktur paket 14-byte.
        </p>
      </div>

      {/* Grid: 2 Kolom Spesifikasi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Parameter Radio nRF24L01+ */}
        <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Radio className="w-4 h-4 text-slate-700" />
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
              Konfigurasi Radio nRF24L01+ (2.4 GHz)
            </h3>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Frekuensi &amp; Channel</span>
              <span className="text-slate-800 tabular-nums font-medium">2.4 GHz ISM (Channel 108 / 2.508 GHz)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Data Rate</span>
              <span className="text-slate-800 tabular-nums font-medium">1 Mbps (RF24_1MBPS)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Power Amplifier (PA)</span>
              <span className="text-slate-800 tabular-nums font-medium">RF24_PA_LOW</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Alamat Pipe (TX / RX)</span>
              <span className="text-slate-800 tabular-nums font-medium">&quot;SVTR1&quot; (Tracker) / &quot;TRK01&quot; (Gate)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Interval Transmisi</span>
              <span className="text-slate-800 tabular-nums font-medium">2000 ms (2 detik)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Struktur Paket</span>
              <span className="text-slate-800 tabular-nums font-medium">14-byte Packed Struct (TrackerPacket)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Auto-ACK</span>
              <span className="text-slate-800 tabular-nums font-medium">Nonaktif (setAutoAck false)</span>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Matriks Pinout ESP32 Tracker & Gateway */}
        <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Cpu className="w-4 h-4 text-slate-700" />
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
              Matriks Alokasi Pinout ESP32 (Aktual)
            </h3>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">nRF24L01+ SPI Bus (VSPI)</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 18(SCK), 19(MISO), 23(MOSI)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">nRF24L01+ Control (CE / CSN)</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 4 (CE), GPIO 5 (CSN)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">GPS NEO-6M/7M/8M (Tracker)</span>
              <span className="text-slate-800 tabular-nums font-medium">UART2 (GPIO 16 RX / 17 TX)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Tombol Darurat SOS (Tracker)</span>
              <span className="text-rose-600 tabular-nums font-semibold">GPIO 13 (INPUT_PULLUP)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">RFID RDM6300 125kHz (Gateway)</span>
              <span className="text-slate-800 tabular-nums font-medium">UART2 (GPIO 16 RX, 9600 bps)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Buzzer Peringatan (Gateway)</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 25 (Digital Output)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">LED Indikator Scan &amp; SOS (Gateway)</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 26 (Digital Output)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default HardwareManager;
