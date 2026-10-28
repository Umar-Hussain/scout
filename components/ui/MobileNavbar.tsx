"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Swords, Puzzle, Brain, Menu, X } from "lucide-react";
import { useState } from "react";

export function MobileNavbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const links = [
    { href: "/scout", label: "Scout", icon: Search },
    { href: "/game", label: "Game Review", icon: Swords },
    { href: "/puzzles", label: "Puzzles", icon: Puzzle },
    { href: "/insights", label: "Insights", icon: Brain },
  ];

  return (
    <div className="md:hidden sticky top-0 z-50 bg-[#262421] border-b border-[#312e2b]">
      <div className="flex items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-7 h-7 rounded bg-[#81b64c] flex items-center justify-center text-white font-black text-base">
            ♟
          </div>
          <span className="text-lg font-black text-white">
            Chess<span className="text-[#81b64c]">Scout</span>
          </span>
        </Link>
        <button
          onClick={() => setOpen(!open)}
          className="p-1.5 text-[#c3c1be] hover:text-white"
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <div className="px-4 py-3 bg-[#21201d] border-t border-[#312e2b] space-y-2">
          {links.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-semibold ${
                  active ? "bg-[#363431] text-[#81b64c]" : "text-[#c3c1be]"
                }`}
              >
                <Icon size={18} />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
