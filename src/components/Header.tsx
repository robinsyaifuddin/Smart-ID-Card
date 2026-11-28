import React, { memo } from "react";
import { Bell } from "lucide-react";

interface HeaderProps {
  totalVisitors: number;
}

const Header = memo(function Header({ totalVisitors }: HeaderProps) {
  return (
    <header className="px-6 py-3 flex items-center justify-end gap-4 border-b border-slate-200/80 bg-white select-none">
      {/* Right Controls: Bell pill + User Profile */}
      <div className="flex items-center gap-3">
        {/* Notification Bell */}
        <button
          className="w-8 h-8 rounded-full border border-slate-200/80 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 transition-colors shadow-2xs relative"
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
