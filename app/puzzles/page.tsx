"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { SearchBar } from "@/components/ui/SearchBar";
import type { ChessPuzzle } from "@/lib/puzzles";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Puzzle,
  Flame,
  Award,
  Sparkles,
  SkipForward,
  Trophy,
} from "lucide-react";

const PuzzleBoard = dynamic(
  () => import("@/components/board/PuzzleBoard").then((m) => m.PuzzleBoard),
  { ssr: false }
);

export default function PuzzlesPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [puzzles, setPuzzles] = useState<ChessPuzzle[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [username, setUsername] = useState("");
  const [streak, setStreak] = useState(0);
  const [solved, setSolved] = useState<Set<number>>(new Set());

  async function handleSearch(u: string, source: "lichess" | "chesscom") {
    setLoading(true);
    setError(null);
    setPuzzles([]);
    setCurrentIdx(0);
    setSolved(new Set());
    setUsername(u);
    try {
      const res = await fetch(
        `/api/puzzles?username=${encodeURIComponent(u)}&source=${source}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to extract puzzles");
      if (!data.puzzles?.length) throw new Error("No blunder puzzles found in recent lost matches");
      setPuzzles(data.puzzles);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  // Auto-load removed — user enters username via SearchBar

  const current = puzzles[currentIdx];

  return (
    <div className="p-4 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-[#262421] rounded-2xl p-6 border border-[#38352f] shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#f0c15c]/20 text-[#f0c15c] text-xs font-bold mb-2">
            <Puzzle size={13} />
            <span>Personal Blunder Re-Trainer</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Train On Your Own Past Mistakes
          </h1>
          <p className="text-xs sm:text-sm text-[#8b8987] mt-1">
            Don't solve random tactics — solve the exact turning points where you blundered in your real games.
          </p>
        </div>

        {/* Streak counter */}
        <div className="flex items-center gap-3 bg-[#21201d] px-4 py-2.5 rounded-xl border border-[#38352f] shrink-0">
          <Flame size={20} className="text-[#e6912c] animate-pulse" />
          <div>
            <div className="text-[10px] text-[#8b8987] font-semibold uppercase">Current Streak</div>
            <div className="text-lg font-black text-white">{streak} Solved</div>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-[#262421] p-4 rounded-xl border border-[#38352f] shadow-md">
        <SearchBar
          onSearch={handleSearch}
          loading={loading}
          placeholder="Generate puzzles from any username..."
        />
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-24 gap-3 bg-[#262421] rounded-xl border border-[#38352f]">
          <div className="w-12 h-12 rounded-full border-4 border-[#38352f] border-t-[#81b64c] animate-spin" />
          <p className="text-sm font-bold text-white">Extracting Turning Points...</p>
        </div>
      )}

      {error && (
        <div className="p-4 bg-[#fa412d]/10 border border-[#fa412d]/30 rounded-xl flex items-center gap-2 text-xs text-[#fa412d]">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && puzzles.length === 0 && (
        <div className="bg-[#262421] rounded-2xl border border-[#38352f] p-10 text-center space-y-5">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#f0c15c]/15 text-[#f0c15c]">
            <Puzzle size={32} />
          </div>
          <div>
            <h3 className="text-xl font-black text-white mb-2">Your mistakes, your training</h3>
            <p className="text-sm text-[#8b8987] max-w-md mx-auto leading-relaxed">
              Enter your username to extract the exact turning points where you blundered in real games — then solve them on board.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2 text-xs text-[#8b8987]">
            {[
              { icon: "🔍", text: "Fetches your recent lost games" },
              { icon: "🤖", text: "Stockfish finds best-move moments" },
              { icon: "🎯", text: "You solve the positions on board" },
            ].map((step) => (
              <div key={step.text} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#21201d] border border-[#38352f]">
                <span>{step.icon}</span>
                <span>{step.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {puzzles.length > 0 && current && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Puzzle Area */}
          <div className="lg:col-span-8 bg-[#262421] rounded-2xl p-5 border border-[#38352f] shadow-lg flex flex-col items-center space-y-4">
            {/* Header info */}
            <div className="w-full flex items-center justify-between pb-3 border-b border-[#38352f]">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-[#f0c15c]/20 text-[#f0c15c] text-xs font-bold">
                  {current.theme}
                </span>
                <span className="text-xs text-[#8b8987]">
                  Move {current.moveNumber} · Play as{" "}
                  <b className="text-white capitalize">{current.playerColor}</b>
                </span>
              </div>
              <div className="text-xs font-mono font-bold text-white">
                Puzzle {currentIdx + 1} of {puzzles.length}
              </div>
            </div>

            {/* Board */}
            <PuzzleBoard
              puzzle={current}
              key={current.id}
              onSolve={() => { setStreak((s) => s + 1); setSolved((prev) => new Set(prev).add(currentIdx)); }}
            />

            {/* Navigation buttons */}
            <div className="w-full max-w-[420px] flex items-center justify-between pt-2 gap-2">
              <button
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
                className="py-2 px-3 chess-btn-dark text-xs flex items-center gap-1.5 disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                <span>Prev</span>
              </button>

              {/* Progress dots */}
              <div className="flex items-center gap-1 overflow-hidden max-w-[160px]">
                {puzzles.slice(Math.max(0, currentIdx - 3), currentIdx + 4).map((_, relIdx) => {
                  const absIdx = Math.max(0, currentIdx - 3) + relIdx;
                  return (
                    <button
                      key={absIdx}
                      onClick={() => setCurrentIdx(absIdx)}
                      className="w-2.5 h-2.5 rounded-full shrink-0 transition-all"
                      style={{
                        background: absIdx === currentIdx
                          ? "#81b64c"
                          : solved.has(absIdx)
                          ? "#5c8bb0"
                          : "#38352f",
                        transform: absIdx === currentIdx ? "scale(1.3)" : "scale(1)",
                      }}
                    />
                  );
                })}
              </div>

              <button
                onClick={() => setCurrentIdx((i) => Math.min(puzzles.length - 1, i + 1))}
                disabled={currentIdx === puzzles.length - 1}
                className="py-2 px-3 chess-btn-green text-xs flex items-center gap-1.5 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Sidebar Puzzle List */}
          <div className="lg:col-span-4 bg-[#262421] rounded-2xl p-4 border border-[#38352f] shadow-lg space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#38352f]">
              <h3 className="font-bold text-white text-xs uppercase tracking-wide">
                Extracted Mistakes ({puzzles.length})
              </h3>
              <span className="text-[11px] text-[#81b64c] font-bold">From Real Games</span>
            </div>

            <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1">
              {puzzles.map((p, idx) => {
                const active = idx === currentIdx;
                return (
                  <button
                    key={p.id}
                    onClick={() => setCurrentIdx(idx)}
                    className={`w-full p-2.5 rounded-xl text-left transition-all flex items-center justify-between ${
                      active
                        ? "bg-[#363431] border border-[#81b64c]/40 text-white"
                        : "hover:bg-[#2c2a26] text-[#c3c1be]"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <span className={active ? "text-[#81b64c]" : ""}>Puzzle {idx + 1}</span>
                        <span className="text-[10px] text-[#8b8987]">({p.theme})</span>
                        {solved.has(idx) && (
                          <span className="text-[9px] px-1 py-0.5 rounded bg-[#5c8bb0]/20 text-[#5c8bb0] font-extrabold">✓</span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#8b8987] mt-0.5">
                        Move {p.moveNumber} · {p.playerColor} to move
                      </div>
                    </div>
                    <span className="text-sm">
                      {p.playerColor === "white" ? "♔" : "♚"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
