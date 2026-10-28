"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Swords,
  Search,
  Puzzle,
  Brain,
  HelpCircle,
  ChevronRight,
  Palette,
} from "lucide-react";
import { useTheme, THEMES } from "./ThemeProvider";

export function Sidebar() {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  const navItems = [
    { href: "/scout", label: "Scout Opponent", icon: Search, badge: null },
    { href: "/game", label: "Game Review", icon: Swords, badge: "SOON" },
    { href: "/puzzles", label: "Puzzles", icon: Puzzle, badge: null },
    { href: "/insights", label: "Player Insights", icon: Brain, badge: null },
  ];

  return (
    <aside className="w-56 bg-[#262421] text-[#c3c1be] flex flex-col justify-between h-screen sticky top-0 border-r border-[#312e2b] select-none shrink-0 z-40 hidden md:flex"
      style={{ background: "var(--bg-sidebar)", borderColor: "var(--card-border)" }}>
      {/* Logo */}
      <div>
        <Link
          href="/"
          className="flex items-center gap-2.5 px-4 pt-4 pb-5 group"
        >
          <div className="w-9 h-9 rounded-md bg-[#81b64c] flex items-center justify-center text-white font-black text-xl shadow-inner shadow-black/20 group-hover:scale-105 transition-transform"
            style={{ background: "var(--accent)" }}>
            ♟
          </div>
          <div>
            <span className="text-xl font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
              Chess<span style={{ color: "var(--accent)" }}>Scout</span>
            </span>
            <span className="text-[10px] font-medium tracking-wide uppercase block -mt-1" style={{ color: "var(--text-muted)" }}>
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
                  active ? "shadow-sm" : ""
                }`}
                style={{
                  background: active ? "var(--bg-card-hover)" : undefined,
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    size={19}
                    style={{ color: active ? "var(--accent)" : "var(--text-muted)" }}
                  />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded"
                    style={{ background: "rgba(240,193,92,0.15)", color: "#f0c15c" }}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Theme Switcher */}
        <div className="mx-3 mt-5 p-3 rounded-xl border"
          style={{ background: "var(--bg-card)", borderColor: "var(--card-border)" }}>
          <div className="flex items-center gap-2 text-xs font-bold mb-2.5"
            style={{ color: "var(--text-primary)" }}>
            <Palette size={13} style={{ color: "var(--accent)" }} />
            <span>Theme</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold transition-all"
                style={{
                  background: theme === t.id ? "var(--bg-card-hover)" : "transparent",
                  color: theme === t.id ? "var(--text-primary)" : "var(--text-muted)",
                  border: theme === t.id ? `1px solid var(--accent)` : "1px solid transparent",
                }}
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: t.dot }} />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom */}
      <div className="p-3 border-t space-y-3" style={{ borderColor: "var(--card-border)" }}>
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
            className="w-full py-2 px-3 chess-btn-dark flex items-center justify-center text-xs"
            style={{ color: "var(--text-secondary)" }}
          >
            Review a Game
          </Link>
        </div>

        {/* Footer */}
        <div className="pt-1 flex items-center justify-center text-[11px] px-1"
          style={{ color: "var(--text-muted)" }}>
          <a
            href="mailto:umarhussain.ml"
            className="flex items-center gap-1.5 hover:opacity-80 transition-opacity"
          >
            <HelpCircle size={13} />
            <span>Help & Support</span>
          </a>
        </div>
      </div>
    </aside>
  );
}
