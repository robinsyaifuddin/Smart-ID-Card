import React, { memo } from "react";
import {
  MapPin,
  FileText,
  UserCheck,
  Radio,
  Clock,
  Layers,
  Settings,
  HelpCircle,
  X,
  Compass,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from "lucide-react";

export type ActiveTabType = "monitoring" | "registration" | "analytics" | "hardware";

interface SidebarNavProps {
  activeTab: ActiveTabType;
  onSelectTab: (tab: ActiveTabType) => void;
  isOpen: boolean;
  onToggle: () => void;
  activeCount: number;
}

const SidebarNav = memo(function SidebarNav({
  activeTab,
  onSelectTab,
  isOpen,
  onToggle,
  activeCount,
}: SidebarNavProps) {
  const menuItems = [
    {
      id: "monitoring" as const,
      label: "Monitoring & Peta GIS",
      icon: MapPin,
      badge: `${activeCount} Aktif`,
    },
    {
      id: "registration" as const,
      label: "Gerbang In & Out (RFID)",
      icon: UserCheck,
    },
    {
      id: "analytics" as const,
      label: "Laporan & Analitik",
      icon: FileText,
    },
    {
      id: "hardware" as const,
      label: "Status LoRa & Hardware",
      icon: Radio,
    },
  ];

  return (
    <>
      {/* Mobile Backdrop only when screen is small (< lg) and open */}
      {isOpen && (
        <div
          onClick={onToggle}
          className="fixed inset-0 bg-slate-900/30 z-30 lg:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      {/* Sidebar: Expanded (w-64) or Collapsed Icon-Only (w-[72px]) in Desktop, Drawer in Mobile */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-white border-r border-slate-200/80 shadow-md lg:shadow-xs flex flex-col justify-between py-5 transition-all duration-300 ease-in-out shrink-0 select-none ${
          isOpen
            ? "w-64 px-4 translate-x-0"
            : "w-[72px] px-3 -translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div
              onClick={onToggle}
              className={`flex items-center gap-3 cursor-pointer ${!isOpen && "mx-auto justify-center"}`}
              title={isOpen ? "Klik untuk ciutkan" : "Klik untuk lebarkan"}
            >
              <div className="w-10 h-10 rounded-full bg-[#104f38] text-white flex items-center justify-center shadow-xs shrink-0 hover:scale-105 transition-transform">
                <Compass className="w-5 h-5 text-emerald-200" />
              </div>
              {isOpen && (
                <div className="overflow-hidden">
                  <span className="text-base font-bold text-slate-900 tracking-tight block truncate">
                    Smart Visitor ID
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium truncate block">
                    TNWK Way Kambas
                  </span>
                </div>
              )}
            </div>

            {/* Close / Toggle Button when open */}
            {isOpen && (
              <button
                onClick={onToggle}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                title="Ciutkan Sidebar"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* SECTION: Menu Utama */}
          <div className="space-y-1.5">
            {isOpen && (
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 pb-1">
                Menu Pengawasan
              </div>
            )}

            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  title={item.label}
                  className={`w-full flex items-center rounded-xl text-xs transition-all relative group cursor-pointer ${
                    isOpen
                      ? "justify-between px-3 py-2.5"
                      : "justify-center p-3"
                  } ${
                    isActive
                      ? "bg-slate-100 text-slate-900 font-semibold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-normal"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      className={`w-5 h-5 shrink-0 transition-colors ${
                        isActive ? "text-slate-900" : "text-slate-400 group-hover:text-slate-700"
                      }`}
                    />
                    {isOpen && <span className="truncate">{item.label}</span>}
                  </div>

                  {/* Badge count when open */}
                  {isOpen && item.badge && (
                    <span className="text-[11px] font-mono text-slate-500 font-medium shrink-0">
                      {item.badge}
                    </span>
                  )}

                  {/* Tooltip on Hover when collapsed */}
                  {!isOpen && (
                    <span className="absolute left-full ml-3 px-2.5 py-1 bg-slate-900 text-white text-xs font-medium rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity shadow-lg z-50">
                      {item.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* SECTION: Zona Kawasan Konservasi */}
          <div className="space-y-1.5 pt-1">
            {isOpen ? (
              <>
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-3 pb-1">
                  Zona Wilayah TNWK
                </div>
                <div className="px-3 py-2 rounded-xl text-xs flex items-center justify-between text-slate-700 bg-slate-50 border border-slate-100">
                  <span className="flex items-center gap-2 truncate">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                    Zona 1: Safe Trekking
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">Bebas</span>
                </div>
                <div className="px-3 py-2 rounded-xl text-xs flex items-center justify-between text-slate-700 bg-slate-50 border border-slate-100">
                  <span className="flex items-center gap-2 truncate">
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                    Zona 2: Penyangga
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">Ranger</span>
                </div>
                <div className="px-3 py-2 rounded-xl text-xs flex items-center justify-between text-slate-700 bg-slate-50 border border-slate-100">
                  <span className="flex items-center gap-2 truncate">
                    <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                    Zona 3: Inti Bahaya
                  </span>
                  <span className="text-[10px] text-rose-600 font-medium font-mono">Ketara</span>
                </div>
              </>
            ) : (
              /* Mini Indicator dots when collapsed */
              <div className="flex flex-col items-center gap-2.5 py-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" title="Zona 1: Safe Trekking" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" title="Zona 2: Penyangga" />
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" title="Zona 3: Inti Bahaya" />
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM SECTION */}
        <div className="space-y-4 pt-4">
          {isOpen ? (
            <>
              <div className="rounded-2xl bg-gradient-to-br from-[#104f38] via-[#0d3f2d] to-[#072419] p-4 text-white text-center shadow-sm">
                <p className="text-xs font-medium leading-snug mb-2.5">
                  Posko Resort Way Kanan Siaga 24 Jam
                </p>
                <button
                  onClick={() => onSelectTab("registration")}
                  className="w-full py-2 px-3 rounded-xl bg-white text-[#104f38] text-xs font-semibold hover:bg-emerald-50 transition-all shadow-2xs active:scale-95 cursor-pointer"
                >
                  Registrasi Tamu Baru
                </button>
              </div>

              <div className="px-2 pt-2 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
                <span>LoRa 921.5 MHz SF9</span>
                <span className="flex items-center gap-1 text-emerald-600 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Online
                </span>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center pt-2 border-t border-slate-100">
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="Gateway LoRa 921.5 MHz Online" />
            </div>
          )}
        </div>
      </aside>
    </>
  );
});

export default SidebarNav;
