"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Swords, Brain, Puzzle, ChevronRight } from "lucide-react";

const links = [
  { href: "/scout", label: "Scout", icon: Search },
  { href: "/game", label: "Game Review", icon: Swords },
  { href: "/insights", label: "Insights", icon: Brain },
  { href: "/puzzles", label: "My Puzzles", icon: Puzzle },
];

export function Navbar() {
  const path = usePathname();
  return (
    <nav
      style={{
        background: "var(--card)",
        borderBottom: "1px solid var(--card-border)",
      }}
      className="sticky top-0 z-50 px-4 py-0 flex items-center gap-8"
    >
      {/* Logo */}
      <Link href="/" className="flex items-center gap-2 py-4 mr-2">
        <span
          className="text-2xl font-black tracking-tight"
          style={{ color: "var(--accent)" }}
        >
          ♟
        </span>
        <span className="text-lg font-bold text-white">ChessScout</span>
      </Link>

      {/* Nav Links */}
      <div className="flex items-center gap-1">
        {links.map(({ href, label, icon: Icon }) => {
          const active = path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-2 px-3 py-4 text-sm font-medium transition-colors relative"
              style={{
                color: active ? "var(--accent)" : "var(--muted)",
                borderBottom: active
                  ? "2px solid var(--accent)"
                  : "2px solid transparent",
              }}
            >
              <Icon size={15} />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
