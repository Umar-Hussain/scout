"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Swords,
  Search,
  Puzzle,
  Brain,
  HelpCircle,
  Globe,
  ChevronRight,
  ShieldCheck,
  Flame,
} from "lucide-react";

export function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    { href: "/scout", label: "Scout Opponent", icon: Search, badge: "PRO" },
    { href: "/game", label: "Game Review", icon: Swords, badge: "LIVE" },
    { href: "/puzzles", label: "Puzzles", icon: Puzzle },
    { href: "/insights", label: "Player Insights", icon: Brain },
  ];

  return (
    <aside className="w-56 bg-[#262421] text-[#c3c1be] flex flex-col justify-between h-screen sticky top-0 border-r border-[#312e2b] select-none shrink-0 z-40 hidden md:flex">
      {/* Logo */}
      <div>
        <Link
          href="/"
          className="flex items-center gap-2.5 px-4 pt-4 pb-5 group"
        >
          <div className="w-9 h-9 rounded-md bg-[#81b64c] flex items-center justify-center text-white font-black text-xl shadow-inner shadow-black/20 group-hover:scale-105 transition-transform">
            ♟
          </div>
          <div>
            <span className="text-xl font-black tracking-tight text-white">
              Chess<span className="text-[#81b64c]">Scout</span>
            </span>
            <span className="text-[10px] text-[#8b8987] font-medium tracking-wide uppercase block -mt-1">
              Prep & Analysis
            </span>
          </div>
        </Link>

        {/* Nav */}
        <nav className="px-2 space-y-0.5">
          {navItems.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-semibold transition-all group ${
                  active
                    ? "bg-[#363431] text-white shadow-sm"
                    : "text-[#c3c1be] hover:bg-[#2c2a26] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    size={19}
                    className={
                      active
                        ? "text-[#81b64c]"
                        : "text-[#8b8987] group-hover:text-white transition-colors"
                    }
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded bg-[#81b64c]/20 text-[#81b64c]">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Quick scout promo box */}
        <div className="mx-3 mt-6 p-3 rounded-xl bg-[#21201d] border border-[#312e2b]">
          <div className="flex items-center gap-2 text-xs text-white font-bold mb-1.5">
            <Flame size={14} className="text-[#e6912c]" />
            <span>Ready for Battle?</span>
          </div>
          <p className="text-[11px] text-[#8b8987] leading-tight mb-2.5">
            Analyze your next opponent's opening traps before you play.
          </p>
          <Link
            href="/scout"
            className="block text-center w-full py-1.5 text-xs font-bold text-white bg-[#363431] hover:bg-[#403d38] rounded-lg transition-colors"
          >
            Launch Scout
          </Link>
        </div>
      </div>

      {/* Bottom */}
      <div className="p-3 border-t border-[#312e2b] space-y-3">
        {/* Status badge */}
        <div className="flex items-center justify-between px-2.5 py-2 bg-[#21201d] rounded-lg border border-[#312e2b]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#81b64c] animate-pulse" />
            <span className="text-[11px] text-white font-medium">APIs Active</span>
          </div>
          <ShieldCheck size={14} className="text-[#81b64c]" />
        </div>

        {/* CTA buttons */}
        <div className="space-y-2">
          <Link
            href="/scout"
            className="w-full py-2.5 px-3 chess-btn-green flex items-center justify-center text-sm gap-2"
          >
            <span>Scout Opponent</span>
            <ChevronRight size={15} />
          </Link>
          <Link
            href="/game"
            className="w-full py-2 px-3 chess-btn-dark flex items-center justify-center text-xs text-[#c3c1be]"
          >
            Review a Game
          </Link>
        </div>

        {/* Footer */}
        <div className="pt-1 flex items-center justify-between text-[11px] text-[#8b8987] px-1">
          <button className="flex items-center gap-1.5 hover:text-white transition-colors">
            <HelpCircle size={13} />
            <span>Help</span>
          </button>
          <button className="flex items-center gap-1.5 hover:text-white transition-colors">
            <Globe size={13} />
            <span>EN</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
