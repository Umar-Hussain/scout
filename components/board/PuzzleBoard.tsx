"use client";

import { Chessboard } from "react-chessboard";
import { Chess } from "chess.js";
import { useState, useEffect } from "react";
import { CheckCircle2, XCircle, RotateCcw, Sparkles } from "lucide-react";
import type { ChessPuzzle } from "@/lib/puzzles";

interface Props {
  puzzle: ChessPuzzle;
  onSolve?: () => void;
}

export function PuzzleBoard({ puzzle, onSolve }: Props) {
  const [attempted, setAttempted] = useState<"correct" | "wrong" | null>(null);
  const [chess] = useState(() => {
    const c = new Chess();
    c.load(puzzle.fen);
    return c;
  });
  const [fen, setFen] = useState(puzzle.fen);

  useEffect(() => {
    setFen(puzzle.fen);
    chess.load(puzzle.fen);
    setAttempted(null);
  }, [puzzle.fen, chess]);

  function onPieceDrop(from: string, to: string): boolean {
    try {
      const move = chess.move({ from, to, promotion: "q" });
      if (!move) return false;
      setFen(chess.fen());

      // If they avoided their blunder move from the real game:
      if (move.san !== puzzle.playerMove) {
        setAttempted("correct");
        if (onSolve) onSolve();
      } else {
        setAttempted("wrong");
        chess.undo();
        setFen(puzzle.fen);
      }
      return true;
    } catch {
      return false;
    }
  }

  function reset() {
    chess.load(puzzle.fen);
    setFen(puzzle.fen);
    setAttempted(null);
  }

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Board Card */}
      <div className="w-full max-w-[420px] p-2 bg-[#21201d] rounded-xl border border-[#38352f] shadow-xl">
        <Chessboard
          options={{
            position: fen,
            onPieceDrop: ({ sourceSquare, targetSquare }) => {
              if (!targetSquare) return false;
              return onPieceDrop(sourceSquare, targetSquare);
            },
            boardOrientation: puzzle.playerColor === "white" ? "white" : "black",
            boardStyle: { width: "100%", borderRadius: "6px" },
            darkSquareStyle: { backgroundColor: "#769656" },
            lightSquareStyle: { backgroundColor: "#eeeed2" },
          }}
        />
      </div>

      {/* Instant Feedback Pill */}
      {attempted === "correct" && (
        <div className="w-full max-w-[420px] py-2.5 px-4 rounded-xl bg-[#81b64c]/20 border border-[#81b64c]/50 flex items-center gap-2.5 text-xs font-bold text-[#81b64c] shadow">
          <CheckCircle2 size={16} />
          <span>Brilliant! You found the winning improvement over your game blunder!</span>
        </div>
      )}

      {attempted === "wrong" && (
        <div className="w-full max-w-[420px] py-2.5 px-4 rounded-xl bg-[#fa412d]/20 border border-[#fa412d]/50 flex items-center gap-2.5 text-xs font-bold text-[#fa412d] shadow">
          <XCircle size={16} />
          <span>That was your game mistake ({puzzle.playerMove})! Look for a tactical tactic.</span>
        </div>
      )}

      {/* Bottom Action Button */}
      <div className="flex gap-2 w-full max-w-[420px]">
        <button
          onClick={reset}
          className="flex-1 py-2 chess-btn-dark text-xs flex items-center justify-center gap-1.5 text-[#c3c1be]"
        >
          <RotateCcw size={13} />
          <span>Reset Position</span>
        </button>
      </div>
    </div>
  );
}
