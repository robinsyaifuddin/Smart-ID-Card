import React, { memo } from "react";
import { Cpu, Radio } from "lucide-react";

const HardwareManager = memo(function HardwareManager() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-slate-900 tracking-tight">Spesifikasi Perangkat Keras &amp; Konfigurasi Radio LoRa</h2>
        <p className="text-xs text-slate-500 font-normal mt-0.5">
          Parameter radio LPWAN (Tabel L3), matriks pinout ESP32 (Tabel L2), dan struktur paket data 20-byte terenkripsi (Tabel L4).
        </p>
      </div>

      {/* Grid: 2 Kolom Spesifikasi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Kolom Kiri: Parameter Radio LoRa SX1262 (Tabel L3) */}
        <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Radio className="w-4 h-4 text-slate-700" />
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
              Konfigurasi Radio LoRa SX1262 (Tabel L3 Proposal)
            </h3>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Frekuensi Operasional</span>
              <span className="text-slate-800 tabular-nums font-medium">921,5 MHz (Kepmen No. 5/2024)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Spreading Factor (SF)</span>
              <span className="text-slate-800 tabular-nums font-medium">SF9 (Jangkauan &amp; ToA Optimal)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Lebar Pita (Bandwidth)</span>
              <span className="text-slate-800 tabular-nums font-medium">125 kHz</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Coding Rate (CR)</span>
              <span className="text-slate-800 tabular-nums font-medium">4/5</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Sync Word (Privat)</span>
              <span className="text-slate-800 tabular-nums font-medium">0x12 (Jaringan Privat TNWK)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Time on Air (ToA)</span>
              <span className="text-slate-800 tabular-nums font-medium">~185 ms per paket 20-byte</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Enkripsi &amp; Autentikasi</span>
              <span className="text-slate-800 tabular-nums font-medium">AES-128-GCM + 32-bit Tag</span>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Matriks Pinout ESP32 Tracker (Tabel L2) */}
        <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Cpu className="w-4 h-4 text-slate-700" />
            <h3 className="text-xs font-semibold text-slate-900 tracking-tight">
              Matriks Alokasi Pinout ESP32 (Tabel L2 Proposal)
            </h3>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">GPS u-blox NEO-6M</span>
              <span className="text-slate-800 tabular-nums font-medium">UART2 (GPIO 16 RX / 17 TX)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">LoRa SX1262 SPI Bus</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 18(SCK), 19(MISO), 23(MOSI)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">LoRa Control (NSS/RST/DIO1)</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 5(NSS), 14(RST), 2(DIO1)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Tombol Darurat SOS</span>
              <span className="text-rose-600 tabular-nums font-semibold">GPIO 13 (Falling Interrupt)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Buzzer Peringatan Fisik</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 25 (PWM Driver)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Motor Getar Haptic Kalung</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 26 (Gate Drive ACK Feedback)</span>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
              <span className="text-slate-500 font-normal">Sensor Baterai ADC</span>
              <span className="text-slate-800 tabular-nums font-medium">GPIO 34 (ADC1_CH6 Divider)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default HardwareManager;
