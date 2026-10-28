"use client";

import { Chessboard } from "react-chessboard";
import { useState, useEffect } from "react";
import { HelpCircle, Sparkles, AlertTriangle, ArrowRight } from "lucide-react";

export function HeroBoard() {
  // Italian Game position with Bg4 inaccuracy (classic scholar / pin tactical blunder)
  const [fen, setFen] = useState("r2qkbnr/ppp2ppp/2np4/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 4 5");
  const [activeSquare, setActiveSquare] = useState("g4");

  return (
    <div className="relative w-full max-w-[460px] mx-auto select-none">
      {/* Board glow & frame */}
      <div className="relative p-2.5 rounded-2xl bg-[#262421] border border-[#3d3a34] shadow-2xl shadow-black/60">
        {/* Floating move classification badge on the board */}
        <div className="absolute top-[48%] right-[16%] z-20 pointer-events-none animate-bounce">
          <div className="w-9 h-9 rounded-full bg-[#f0c15c] border-2 border-white/80 shadow-lg flex items-center justify-center text-black font-black text-lg">
            ?
          </div>
        </div>

        {/* Turn indicator banner */}
        <div className="flex items-center justify-between px-3 py-1.5 mb-2 bg-[#21201d] rounded-lg border border-[#312e2b] text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-white border border-gray-400" />
            <span className="text-white font-semibold">White to move</span>
          </div>
          <span className="text-[#81b64c] font-bold text-[11px] flex items-center gap-1">
            <Sparkles size={12} /> Stockfish +2.8
          </span>
        </div>

        {/* The Chessboard */}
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

        {/* Tactical note bottom bar */}
        <div className="mt-2.5 px-3 py-2 bg-[#21201d] rounded-lg border border-[#312e2b] flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded bg-[#f0c15c]/20 text-[#f0c15c] font-extrabold text-[10px]">
              INACCURACY
            </span>
            <span className="text-[#c3c1be] text-[11px]">
              4...Bg4? invites <b className="text-white">5.Nxe5!</b>
            </span>
          </div>
          <span className="text-[11px] text-[#81b64c] font-bold cursor-pointer hover:underline flex items-center gap-0.5">
            Test line <ArrowRight size={11} />
          </span>
        </div>
      </div>
    </div>
  );
}
