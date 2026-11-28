import React, { memo } from "react";
import { Bell, Menu, Compass } from "lucide-react";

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
          <div className="w-7 h-7 rounded-full bg-[#104f38] text-white flex items-center justify-center shadow-xs">
            <Compass className="w-4 h-4 text-emerald-200" />
          </div>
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
          <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden ring-1 ring-slate-200 shrink-0">
            <img
              src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"
              alt="Owner"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="hidden sm:block text-left leading-tight">
            <div className="text-[10px] text-slate-600 font-medium">Operator</div>
            <div className="text-xs font-semibold text-slate-900">Rakatul Ratul</div>
          </div>
        </div>
      </div>
    </header>
  );
});

export default Header;
