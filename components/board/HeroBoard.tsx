"use client";

import { Chessboard } from "react-chessboard";
import { useState, useEffect, useRef } from "react";
import { Sparkles, ArrowRight, Cpu } from "lucide-react";
import { Chess } from "chess.js";

// Immortal Game: Kasparov vs Topalov, Wijk aan Zee 1999 — a spectacular showcase
const DEMO_GAME_MOVES = [
  "e4", "d6", "d4", "Nf6", "Nc3", "g6", "Be3", "Bg7", "Qd2", "c6", "f3", "b5",
  "Nge2", "Nbd7", "Bh6", "Bxh6", "Qxh6", "Bb7", "a3", "e5", "O-O-O", "Qe7",
  "Kb1", "a6", "Nc1", "O-O-O", "Nb3", "exd4", "Rxd4", "c5", "Rd1", "Nb6",
  "g3", "Kb8", "Na5", "Ba8", "Bh3", "d5", "Qf4+", "Ka7", "Rhe1", "d4",
  "Nd5", "Nbxd5", "exd5", "Qd6", "Rxd4", "cxd4", "Re7+", "Kb6", "Qxd4+",
  "Kxa5", "b4+", "Ka4", "Qc3", "Qxd5", "Ra7", "Bb7", "Rxb7", "Qc4",
  "Qxf6", "Kxa3", "Qxa6+", "Kxb4", "c3+", "Kxc3", "Qa1+", "Kd2", "Qb2+",
  "Kd1", "Bf1",
];

type MoveClassification = "book" | "best" | "brilliant" | "blunder" | "good" | "inaccuracy";

const STEP_ANNOTATIONS: Partial<Record<number, { icon: string; label: string; color: string; eval: string }>> = {
  0: { icon: "📖", label: "Opening", color: "#d5a47e", eval: "+0.1" },
  6: { icon: "●", label: "Theory", color: "#95b261", eval: "+0.2" },
  12: { icon: "!!", label: "Brilliant", color: "#1baca6", eval: "+1.4" },
  18: { icon: "★", label: "Best Move", color: "#81b64c", eval: "+0.8" },
  22: { icon: "!", label: "Great Move", color: "#5c8bb0", eval: "+2.3" },
  28: { icon: "!!", label: "Brilliant", color: "#1baca6", eval: "+3.1" },
  34: { icon: "★", label: "Best", color: "#81b64c", eval: "+4.2" },
  40: { icon: "!!", label: "Decisive Blow", color: "#1baca6", eval: "+8.5" },
  46: { icon: "★", label: "Winning", color: "#81b64c", eval: "+Mate" },
};

export function HeroBoard() {
  const [fen, setFen] = useState("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
  const [moveIdx, setMoveIdx] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(true);
  const chessRef = useRef(new Chess());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const annotation = STEP_ANNOTATIONS[moveIdx] ?? null;
  const moveNum = Math.ceil((moveIdx + 1) / 2);
  const isWhiteTurn = moveIdx % 2 === -1 || moveIdx % 2 === 1;

  useEffect(() => {
    if (!isPlaying) return;

    timerRef.current = setInterval(() => {
      setMoveIdx((idx) => {
        const nextIdx = idx + 1;
        if (nextIdx >= DEMO_GAME_MOVES.length) {
          // Reset
          chessRef.current = new Chess();
          setFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
          return -1;
        }
        const move = DEMO_GAME_MOVES[nextIdx];
        try {
          chessRef.current.move(move);
          setFen(chessRef.current.fen());
        } catch {
          chessRef.current = new Chess();
          setFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
          return -1;
        }
        return nextIdx;
      });
    }, 1200);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying]);

  const evalStr = annotation?.eval ?? (moveIdx < 0 ? "0.0" : "+0.4");

  return (
    <div
      className="relative w-full max-w-[460px] mx-auto select-none cursor-pointer"
      onClick={() => setIsPlaying((v) => !v)}
      title={isPlaying ? "Click to pause" : "Click to resume"}
    >
      {/* Board frame */}
      <div className="relative p-2.5 rounded-2xl bg-[#262421] border border-[#3d3a34] shadow-2xl shadow-black/60">
        {/* Floating classification badge */}
        {annotation && (
          <div
            className="absolute top-[46%] right-[14%] z-20 pointer-events-none"
            key={moveIdx}
            style={{ animation: "fadeInBounce 0.5s ease-out" }}
          >
            <div
              className="w-9 h-9 rounded-full border-2 border-white/70 shadow-lg flex items-center justify-center font-black text-lg"
              style={{ background: annotation.color, color: "#fff" }}
            >
              {annotation.icon.length <= 2 ? annotation.icon : "!"}
            </div>
          </div>
        )}

        {/* Turn indicator */}
        <div className="flex items-center justify-between px-3 py-1.5 mb-2 bg-[#21201d] rounded-lg border border-[#312e2b] text-xs">
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full border border-gray-400 transition-colors"
              style={{ background: isWhiteTurn ? "#f0f0f0" : "#1a1917" }}
            />
            <span className="text-white font-semibold">
              {moveIdx < 0
                ? "Kasparov vs Topalov, 1999"
                : `Move ${moveNum}: ${DEMO_GAME_MOVES[moveIdx]}`}
            </span>
          </div>
          <span className="text-[#81b64c] font-bold text-[11px] flex items-center gap-1">
            <Cpu size={11} />
            {evalStr}
          </span>
        </div>

        {/* Chessboard */}
        <div className="rounded-xl overflow-hidden shadow-inner">
          <Chessboard
            options={{
              position: fen,
              allowDragging: false,
              boardStyle: { width: "100%", borderRadius: "8px" },
              darkSquareStyle: { backgroundColor: "#769656" },
              lightSquareStyle: { backgroundColor: "#eeeed2" },
            }}
          />
        </div>

        {/* Bottom bar */}
        <div className="mt-2.5 px-3 py-2 bg-[#21201d] rounded-lg border border-[#312e2b] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            {annotation ? (
              <>
                <span
                  className="px-1.5 py-0.5 rounded font-extrabold text-[10px] uppercase"
                  style={{ background: annotation.color + "30", color: annotation.color }}
                >
                  {annotation.label}
                </span>
                <span className="text-[#c3c1be] text-[11px]">
                  {moveIdx < 0 ? "Watch a Grandmaster classic" : `${DEMO_GAME_MOVES[moveIdx]} played`}
                </span>
              </>
            ) : (
              <>
                <span className="px-1.5 py-0.5 rounded bg-[#312e2b] text-[#8b8987] font-semibold text-[10px] uppercase">
                  {isPlaying ? "▶ Live Demo" : "⏸ Paused"}
                </span>
                <span className="text-[#c3c1be] text-[11px]">Kasparov's Immortal — click to {isPlaying ? "pause" : "resume"}</span>
              </>
            )}
          </div>
          <span className="text-[11px] text-[#81b64c] font-bold flex items-center gap-0.5">
            Scout <ArrowRight size={11} />
          </span>
        </div>
      </div>

      <style>{`
        @keyframes fadeInBounce {
          0% { opacity: 0; transform: scale(0.4) translateY(-8px); }
          60% { opacity: 1; transform: scale(1.15) translateY(2px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}
