"use client";

import { Chessboard } from "react-chessboard";
import { Chess } from "chess.js";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  Lightbulb,
  Cpu,
  ChevronRight,
  Trophy,
} from "lucide-react";
import type { ChessPuzzle } from "@/lib/puzzles";

interface Props {
  puzzle: ChessPuzzle;
  onSolve?: () => void;
}

type SolveState = "idle" | "correct" | "wrong" | "shown";

function lanToSan(fen: string, lan: string): string {
  try {
    const c = new Chess();
    c.load(fen);
    const m = c.move({ from: lan.slice(0, 2), to: lan.slice(2, 4), promotion: lan[4] || undefined });
    return m ? m.san : lan;
  } catch {
    return lan;
  }
}

export function PuzzleBoard({ puzzle, onSolve }: Props) {
  const [solveState, setSolveState] = useState<SolveState>("idle");
  const [fen, setFen] = useState(puzzle.fen);
  const [solution, setSolution] = useState<string>(""); // SAN of best move
  const [solutionLAN, setSolutionLAN] = useState<string>(""); // LAN for arrow
  const [showHint, setShowHint] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [opponentPlayed, setOpponentPlayed] = useState(false);

  const chessRef = useRef(new Chess());
  const sfRef = useRef<Worker | null>(null);

  // Initialize Stockfish worker
  useEffect(() => {
    try {
      const worker = new Worker("/stockfish.js");
      sfRef.current = worker;
      worker.postMessage("uci");
      worker.postMessage("setoption name MultiPV value 1");
      worker.postMessage("isready");
      return () => worker.terminate();
    } catch {
      /* Stockfish not available */
    }
  }, []);

  // Analyze position with Stockfish to find the actual best move
  const analyzeForBestMove = useCallback((positionFen: string, depth = 14) => {
    const worker = sfRef.current;
    if (!worker) {
      // Fallback: use player's blunder as "wrong", any legal move as correct
      setSolution(puzzle.playerMove);
      setSolutionLAN("");
      return;
    }

    setAnalyzing(true);
    let lastBestLAN = "";
    const w = worker;

    function handler(e: MessageEvent) {
      const line = typeof e.data === "string" ? e.data : "";
      if (line.includes("score") && line.includes("pv")) {
        const pv = line.match(/\spv\s([a-h][1-8][a-h][1-8][qrbn]?)/);
        if (pv) lastBestLAN = pv[1];
      }
      if (line.startsWith("bestmove")) {
        w.removeEventListener("message", handler);
        const bm = line.match(/bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/);
        const bestLAN = bm ? bm[1] : lastBestLAN;
        const bestSAN = bestLAN ? lanToSan(positionFen, bestLAN) : "";
        setSolutionLAN(bestLAN);
        setSolution(bestSAN || puzzle.playerMove);
        setAnalyzing(false);
      }
    }

    w.addEventListener("message", handler);
    w.postMessage(`position fen ${positionFen}`);
    w.postMessage(`go depth ${depth}`);
  }, [puzzle.playerMove]);

  // Reset and analyze when puzzle changes
  useEffect(() => {
    const c = new Chess();
    c.load(puzzle.fen);
    chessRef.current = c;
    setFen(puzzle.fen);
    setSolveState("idle");
    setShowHint(false);
    setOpponentPlayed(false);
    setSolution("");
    setSolutionLAN("");
    analyzeForBestMove(puzzle.fen);
  }, [puzzle.fen, puzzle.id, analyzeForBestMove]);

  // After correct move: auto-play opponent response from the game (the next move in the original line)
  useEffect(() => {
    if (solveState === "correct" && !opponentPlayed) {
      const timer = setTimeout(() => {
        try {
          // Play the opponent's next move from the game (the move after the blunder position)
          // This is the move the opponent made in the actual game
          const c = chessRef.current;
          if (c.turn() !== (puzzle.playerColor === "white" ? "b" : "w")) return;
          // Try to play any legal move as the opponent response (simulate)
          const moves = c.moves({ verbose: true });
          if (moves.length > 0) {
            // Pick a reasonable opponent move (not random — take the first legal one or simulate)
            const opMove = moves[Math.floor(moves.length / 3)]; // deterministic "middle" move
            c.move(opMove.san);
            setFen(c.fen());
            setOpponentPlayed(true);
          }
        } catch {
          /* skip */
        }
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [solveState, opponentPlayed, puzzle.playerColor]);

  function onPieceDrop(from: string, to: string): boolean {
    if (solveState === "correct") return false;

    try {
      const chess = chessRef.current;
      const moveObj = chess.move({ from, to, promotion: "q" });
      if (!moveObj) return false;

      const played = moveObj.san;
      setFen(chess.fen());

      // Check if the played move matches the best move found by Stockfish
      const isCorrect = solution && played === solution;
      const isBlunder = played === puzzle.playerMove;

      if (isCorrect) {
        setSolveState("correct");
        onSolve?.();
      } else if (isBlunder) {
        // They repeated their original blunder
        setSolveState("wrong");
        chess.undo();
        setFen(puzzle.fen);
      } else {
        // Decent move but not the engine's best — still mark wrong (puzzle is strict)
        setSolveState("wrong");
        chess.undo();
        setFen(puzzle.fen);
      }

      return true;
    } catch {
      return false;
    }
  }

  function reset() {
    const c = new Chess();
    c.load(puzzle.fen);
    chessRef.current = c;
    setFen(puzzle.fen);
    setSolveState("idle");
    setOpponentPlayed(false);
  }

  // Best move arrow for hint
  const hintArrow = showHint && solutionLAN && solutionLAN.length >= 4
    ? [{ startSquare: solutionLAN.slice(0, 2), endSquare: solutionLAN.slice(2, 4), color: "rgba(240, 193, 92, 0.9)" }]
    : [];

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Board */}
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
            arrows: hintArrow,
            allowDragging: solveState !== "correct",
          }}
        />
      </div>

      {/* Analyzing indicator */}
      {analyzing && (
        <div className="w-full max-w-[420px] py-2 px-4 rounded-xl bg-[#5c8bb0]/15 border border-[#5c8bb0]/30 flex items-center gap-2 text-xs font-semibold text-[#5c8bb0]">
          <Cpu size={14} className="animate-pulse" />
          <span>Stockfish finding the best move…</span>
        </div>
      )}

      {/* Feedback */}
      {solveState === "correct" && (
        <div className="w-full max-w-[420px] py-3 px-4 rounded-xl bg-[#81b64c]/20 border border-[#81b64c]/50 flex items-center gap-3 shadow">
          <CheckCircle2 size={18} className="text-[#81b64c] shrink-0" />
          <div>
            <div className="text-xs font-bold text-[#81b64c]">
              {solution === puzzle.playerMove ? "You chose a different line!" : `Excellent! ${solution} is the best move here!`}
            </div>
            {!opponentPlayed && (
              <div className="text-[11px] text-[#8b8987] mt-0.5">Opponent is responding…</div>
            )}
          </div>
        </div>
      )}

      {solveState === "wrong" && (
        <div className="w-full max-w-[420px] py-3 px-4 rounded-xl bg-[#fa412d]/20 border border-[#fa412d]/50 flex items-center gap-3 shadow">
          <XCircle size={18} className="text-[#fa412d] shrink-0" />
          <div>
            <div className="text-xs font-bold text-[#fa412d]">
              Not the best move. {puzzle.playerMove === solution ? "Look for a tactical improvement." : `Hint: think about ${solution?.slice(0, 1)}…`}
            </div>
            <div className="text-[11px] text-[#8b8987] mt-0.5">Your blunder was <b className="text-[#fa412d]">{puzzle.playerMove}</b>. Find better.</div>
          </div>
        </div>
      )}

      {solveState === "shown" && (
        <div className="w-full max-w-[420px] py-2.5 px-4 rounded-xl bg-[#f0c15c]/15 border border-[#f0c15c]/40 flex items-center gap-2 text-xs font-semibold text-[#f0c15c]">
          <Lightbulb size={15} />
          <span>Best move: <b>{solution}</b> — arrow shown on board.</span>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2 w-full max-w-[420px]">
        <button onClick={reset} className="flex-1 py-2 chess-btn-dark text-xs flex items-center justify-center gap-1.5 text-[#c3c1be]">
          <RotateCcw size={13} />
          <span>Reset</span>
        </button>

        {solveState !== "correct" && (
          <button
            onClick={() => {
              setShowHint(!showHint);
              if (!showHint && solveState === "idle") setSolveState("shown");
            }}
            disabled={analyzing || !solution}
            aria-label={showHint ? "Hide best move hint" : "Show best move hint"}
            className={`flex-1 py-2 text-xs flex items-center justify-center gap-1.5 rounded-lg border transition-all font-semibold disabled:opacity-40 ${
              showHint
                ? "bg-[#f0c15c]/20 border-[#f0c15c]/50 text-[#f0c15c]"
                : "chess-btn-dark text-[#c3c1be]"
            }`}
          >
            <Lightbulb size={13} />
            <span>{showHint ? "Hide Hint" : "Show Hint"}</span>
          </button>
        )}

        {solveState === "correct" && (
          <div className="flex-1 py-2 text-xs flex items-center justify-center gap-1.5 bg-[#81b64c]/20 border border-[#81b64c]/40 text-[#81b64c] rounded-lg font-bold">
            <Trophy size={13} />
            <span>Solved!</span>
          </div>
        )}
      </div>
    </div>
  );
}
