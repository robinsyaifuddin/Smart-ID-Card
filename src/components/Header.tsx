import React, { memo } from "react";
import { Menu, Usb, User } from "lucide-react";

interface HeaderProps {
  totalVisitors: number;
  onToggleSidebar?: () => void;
  serialConnected?: boolean;
  serialStatus?: string;
  onConnectSerial?: () => void;
  onDisconnectSerial?: () => void;
}

const Header = memo(function Header({
  totalVisitors,
  onToggleSidebar,
  serialConnected = false,
  serialStatus = "RDM6300 Belum Terhubung",
  onConnectSerial,
  onDisconnectSerial,
}: HeaderProps) {
  return (
    <header className="px-4 md:px-6 h-16 flex items-center justify-between border-b border-slate-200/80 bg-white select-none shrink-0 z-20">
      {/* Left: Mobile hamburger toggle, brand indicator & RDM6300 USB controls */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="lg:hidden flex items-center gap-2">
          <img
            src="/logo.webp"
            alt="Smart Visitor ID"
            width={28}
            height={28}
            decoding="async"
            className="w-7 h-7 object-contain shrink-0"
          />
          <span className="text-sm font-semibold text-slate-900 tracking-tight">
            Smart Visitor ID
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={serialConnected ? onDisconnectSerial : onConnectSerial}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-white shadow-md transition-all cursor-pointer active:scale-95 shrink-0 ${
              serialConnected
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-[#11422e] hover:bg-[#0d3524]"
            }`}
          >
            <Usb className="w-3.5 h-3.5" />
            {serialConnected ? "Putuskan" : "Hubungkan USB"}
          </button>

          <span
            className={`text-[11px] font-medium flex items-center gap-1.5 ${
              serialConnected ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                serialConnected ? "bg-emerald-500 animate-pulse" : "bg-slate-300"
              }`}
            />
            <span className="hidden sm:inline">{serialStatus}</span>
          </span>
        </div>
      </div>

      {/* Right Controls: User Profile */}
      <div className="flex items-center gap-3">
        {/* User Profile */}
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200/80 flex items-center justify-center text-slate-700 shrink-0">
            <User className="w-4 h-4" />
          </div>
          <span className="hidden sm:block text-xs font-semibold text-slate-900">
            Petugas Konservasi
          </span>
        </div>
      </div>
    </header>
  );
});

export default Header;
