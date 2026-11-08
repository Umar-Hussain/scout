"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Swords,
  Brain,
  Puzzle,
  ChevronRight,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Target,
  Trophy,
  Flame
} from "lucide-react";

const HeroBoard = dynamic(
  () => import("@/components/board/HeroBoard").then((m) => m.HeroBoard),
  { ssr: false }
);

export default function HomePage() {
  const [username, setUsername] = useState("");
  const [platform, setPlatform] = useState<"lichess" | "chesscom">("lichess");
  const router = useRouter();

  function handleQuickSearch(e: React.FormEvent) {
    e.preventDefault();
    if (username.trim()) {
      router.push(`/scout?username=${encodeURIComponent(username.trim())}&source=${platform}`);
    }
  }

  return (
    <div className="min-h-full px-4 lg:px-12 py-8 lg:py-14 max-w-7xl mx-auto flex flex-col justify-center">
      {/* Hero Section matching screenshot layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left column: Interactive Chessboard */}
        <div className="lg:col-span-6 flex justify-center order-2 lg:order-1">
          <HeroBoard />
        </div>

        {/* Right column: Headline & CTAs */}
        <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left order-1 lg:order-2">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#81b64c]/15 border border-[#81b64c]/30 text-[#81b64c] text-xs font-bold mb-4">
            <Sparkles size={13} />
            <span>Built for Tournament Prep & Serious Players</span>
          </div>

          {/* Huge Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.08] mb-4">
            Play Chess Online <br />
            <span className="text-[#81b64c]">and Outsmart</span> <br />
            Every Opponent!
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg text-[#c3c1be] max-w-xl mb-7 leading-relaxed font-normal">
            Pull recent games directly from Lichess and Chess.com public APIs.
            Expose where opponents leave theory, exploit their losing lines, and analyze blunders with Stockfish WASM.
          </p>

          {/* Big Green 3D CTA Button */}
          <div className="w-full max-w-md space-y-3 mb-8">
            <Link
              href="/scout"
              className="w-full py-4 px-8 chess-btn-green flex items-center justify-center text-lg sm:text-xl font-extrabold gap-3 shadow-xl"
            >
              <span>Get Started Free</span>
              <ChevronRight size={22} />
            </Link>

            {/* Quick Scout Search Bar */}
            <form
              onSubmit={handleQuickSearch}
              className="flex items-center gap-2 p-1.5 bg-[#21201d] rounded-xl border border-[#3d3a34] shadow-inner"
            >
              {/* Platform Switcher */}
              <div className="flex bg-[#2c2a26] rounded-lg p-0.5 border border-[#3d3a34] shrink-0 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPlatform("lichess")}
                  className={`px-2.5 py-1.5 rounded-md transition-colors ${
                    platform === "lichess" ? "bg-[#81b64c] text-white" : "text-[#8b8987] hover:text-white"
                  }`}
                >
                  Lichess
                </button>
                <button
                  type="button"
                  onClick={() => setPlatform("chesscom")}
                  className={`px-2.5 py-1.5 rounded-md transition-colors ${
                    platform === "chesscom" ? "bg-[#81b64c] text-white" : "text-[#8b8987] hover:text-white"
                  }`}
                >
                  Chess.com
                </button>
              </div>

              {/* Input */}
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter player username..."
                className="w-full bg-transparent px-3 py-1.5 text-sm text-white placeholder-[#8b8987] outline-none"
              />

              {/* Search button */}
              <button
                type="submit"
                className="px-4 py-1.5 chess-btn-green text-xs font-bold shrink-0"
              >
                Scout
              </button>
            </form>
          </div>

          {/* Social Proof Stats */}
          <div className="flex items-center gap-6 pt-2 text-xs text-[#8b8987] font-semibold border-t border-[#312e2b] w-full justify-center lg:justify-start">
            <div className="flex items-center gap-1.5">
              <ShieldCheck size={16} className="text-[#81b64c]" />
              <span className="text-[#c3c1be]">Lichess & Chess.com</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Trophy size={16} className="text-[#5c8bb0]" />
              <span className="text-[#c3c1be]">100% Free & Open</span>
            </div>
          </div>
        </div>
      </div>

      {/* Feature Grid Below Hero */}
      <div className="mt-16 pt-10 border-t border-[#312e2b]">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-black text-white">Engineered For Match Preparation</h2>
          <p className="text-sm text-[#8b8987]">Everything you need to scout and analyze like a Grandmaster</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              href: "/scout",
              icon: Target,
              color: "#81b64c",
              title: "Opponent Scouting",
              desc: "Repertoire breakdown as White and Black, win percentages, theory departure depth, and counter recommendations.",
              soon: false,
            },
            {
              href: "/game",
              icon: Swords,
              color: "#5c8bb0",
              title: "Game Review",
              desc: "Move-by-move Stockfish evaluation, best-move arrows, accuracy scores, and auto-play.",
              soon: false,
            },
            {
              href: "/insights",
              icon: Brain,
              color: "#d5a47e",
              title: "Player Insights",
              desc: "Identify whether you collapse in opening, middlegame, or endgame, and how time scrambles hurt your accuracy.",
              soon: false,
            },
            {
              href: "/puzzles",
              icon: Puzzle,
              color: "#f0c15c",
              title: "Personal Puzzles",
              desc: "Turn your own real blunder moments from past games into tactical training exercises you can solve on board.",
              soon: false,
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <Link
                key={f.title}
                href={f.href}
                className="group p-5 bg-[#262421] hover:bg-[#2c2a26] border border-[#38352f] hover:border-[#81b64c]/50 rounded-xl transition-all shadow-md relative"
              >
                {f.soon && (
                  <span className="absolute top-3 right-3 text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-[#f0c15c]/20 text-[#f0c15c] uppercase tracking-wide">
                    Soon
                  </span>
                )}
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center mb-3 font-bold"
                  style={{ backgroundColor: `${f.color}20`, color: f.color }}
                >
                  <Icon size={20} />
                </div>
                <h3 className="text-base font-bold text-white mb-1.5 group-hover:text-[#81b64c] transition-colors">
                  {f.title}
                </h3>
                <p className="text-xs text-[#8b8987] leading-relaxed">{f.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
