import React, { memo } from "react";
import { Bell, Menu, User } from "lucide-react";

interface HeaderProps {
  totalVisitors: number;
  onToggleSidebar?: () => void;
}

const Header = memo(function Header({ totalVisitors, onToggleSidebar }: HeaderProps) {
  return (
    <header className="px-4 md:px-6 py-2.5 md:py-3 flex items-center justify-between border-b border-slate-200/80 bg-white select-none shrink-0 z-20">
      {/* Left: Mobile hamburger toggle & brand indicator */}
      <div className="flex items-center gap-2.5">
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
      </div>

      {/* Right Controls: Bell pill + User Profile */}
      <div className="flex items-center gap-3">
        {/* Notification Bell */}
        <button
          className="w-8 h-8 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-colors shadow-2xs relative cursor-pointer"
          aria-label="Alerts"
        >
          <Bell className="w-4 h-4 text-slate-700" />
          <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-1.5 right-1.5 border-2 border-white" />
        </button>

        {/* User Profile */}
        <div className="flex items-center gap-2 pl-1">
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
