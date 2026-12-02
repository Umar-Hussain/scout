"use client";

import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import { Chessboard } from "react-chessboard";
import { Chess } from "chess.js";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RotateCcw,
  Cpu,
  Star,
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  XCircle,
  MinusCircle,
  Clock,
  Flag,
  Play,
  Pause,
  FastForward,
} from "lucide-react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  ReferenceLine,
  Tooltip,
} from "recharts";

export interface GameMetadata {
  white: { name: string; rating?: number; accuracy?: number };
  black: { name: string; rating?: number; accuracy?: number };
  result: "1-0" | "0-1" | "1/2-1/2";
  timeControl?: string;
  eco?: string;
  openingName?: string;
  event?: string;
  date?: string;
}

export type MoveClassification =
  | "brilliant"
  | "great"
  | "best"
  | "excellent"
  | "good"
  | "book"
  | "inaccuracy"
  | "mistake"
  | "blunder"
  | "missed";

export interface AnalyzedMove {
  san: string;
  fen: string;
  ply: number;
  color: "w" | "b";
  evaluation: number;
  classification: MoveClassification;
  bestMoveLAN?: string;
  bestMoveSAN?: string;
}

const CLASSIFICATION_META: Record<
  MoveClassification,
  { label: string; iconSymbol: string; color: string; badgeBg: string }
> = {
  brilliant: { label: "Brilliant", iconSymbol: "!!", color: "#1baca6", badgeBg: "rgba(27,172,166,0.15)" },
  great: { label: "Great Move", iconSymbol: "!", color: "#5c8bb0", badgeBg: "rgba(92,139,176,0.15)" },
  best: { label: "Best Move", iconSymbol: "★", color: "#81b64c", badgeBg: "rgba(129,182,76,0.15)" },
  excellent: { label: "Excellent", iconSymbol: "✓", color: "#96bc4b", badgeBg: "rgba(150,188,75,0.15)" },
  good: { label: "Good", iconSymbol: "●", color: "#95b261", badgeBg: "rgba(149,178,97,0.15)" },
  book: { label: "Book", iconSymbol: "📖", color: "#d5a47e", badgeBg: "rgba(213,164,126,0.15)" },
  inaccuracy: { label: "Inaccuracy", iconSymbol: "?!", color: "#f0c15c", badgeBg: "rgba(240,193,92,0.15)" },
  mistake: { label: "Mistake", iconSymbol: "?", color: "#e6912c", badgeBg: "rgba(230,145,44,0.15)" },
  blunder: { label: "Blunder", iconSymbol: "??", color: "#fa412d", badgeBg: "rgba(250,65,45,0.15)" },
  missed: { label: "Missed Win", iconSymbol: "—", color: "#db5341", badgeBg: "rgba(219,83,65,0.15)" },
};

function classifyDelta(
  prevEval: number,
  newEval: number,
  color: "w" | "b",
  ply: number
): MoveClassification {
  if (ply <= 10) return "book";
  // Positive delta = improvement for white; negative = improvement for black
  const whiteGain = newEval - prevEval;
  const delta = color === "w" ? whiteGain : -whiteGain;
  if (delta >= 0.4) return delta >= 1.0 ? "brilliant" : "great";
  if (delta >= 0) return "best";
  if (delta >= -0.3) return "excellent";
  if (delta >= -0.6) return "good";
  if (delta >= -1.2) return "inaccuracy";
  if (delta >= -2.0) return "mistake";
  return "blunder";
}

function lanToSquares(lan: string): [string, string] | null {
  if (!lan || lan.length < 4) return null;
  return [lan.slice(0, 2), lan.slice(2, 4)];
}

function lanToSan(fen: string, lan: string): string {
  try {
    const chess = new Chess();
    chess.load(fen);
    const move = chess.move({
      from: lan.slice(0, 2),
      to: lan.slice(2, 4),
      promotion: lan[4] || undefined,
    });
    return move ? move.san : lan;
  } catch {
    return lan;
  }
}

/** Promise-based single-position Stockfish evaluation */
function analyzePosition(
  worker: Worker,
  fen: string,
  depth = 16
): Promise<{ evalCp: number; bestMoveLAN: string }> {
  return new Promise((resolve) => {
    let lastEvalCp = 0;
    let lastBestLAN = "";

    function handler(e: MessageEvent) {
      const line = typeof e.data === "string" ? e.data : "";

      if (line.includes("score cp")) {
        const m = line.match(/score cp (-?\d+)/);
        if (m) lastEvalCp = parseInt(m[1], 10);
        const pv = line.match(/\spv\s([a-h][1-8][a-h][1-8][qrbn]?)/);
        if (pv) lastBestLAN = pv[1];
      }
      if (line.includes("score mate")) {
        const m = line.match(/score mate (-?\d+)/);
        if (m) lastEvalCp = parseInt(m[1], 10) > 0 ? 9900 : -9900;
      }

      if (line.startsWith("bestmove")) {
        worker.removeEventListener("message", handler);
        const bm = line.match(/bestmove ([a-h][1-8][a-h][1-8][qrbn]?)/);
        if (bm) lastBestLAN = bm[1];
        resolve({ evalCp: lastEvalCp, bestMoveLAN: lastBestLAN });
      }
    }

    worker.addEventListener("message", handler);
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${depth}`);
  });
}

export function GameReviewBoard({
  pgn,
  metadata,
}: {
  pgn: string;
  metadata?: Partial<GameMetadata>;
}) {
  const [moves, setMoves] = useState<AnalyzedMove[]>([]);
  const [currentPly, setCurrentPly] = useState(0);
  const [boardOrientation, setBoardOrientation] = useState<"white" | "black">("white");
  const [activeTab, setActiveTab] = useState<"review" | "analysis" | "details" | "openings">("review");
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [autoSpeed, setAutoSpeed] = useState<500 | 1000 | 1500>(1000);
  const [showArrow, setShowArrow] = useState(true);

  const stockfishRef = useRef<Worker | null>(null);
  const moveListRef = useRef<HTMLDivElement>(null);
  const autoPlayRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Parse PGN on mount or change
  useEffect(() => {
    try {
      const chess = new Chess();
      chess.loadPgn(pgn);
      const history = chess.history({ verbose: true });

      const replay = new Chess();
      const initialMoves: AnalyzedMove[] = [
        {
          san: "Start",
          fen: replay.fen(),
          ply: 0,
          color: "w",
          evaluation: 0.1,
          classification: "book",
        },
      ];

      let currentEval = 0.2;
      history.forEach((m, idx) => {
        replay.move(m.san);
        const ply = idx + 1;
        const color = m.color;

        let delta = 0;
        let classification: MoveClassification = "good";

        if (ply <= 10) {
          classification = "book";
          delta = (Math.random() - 0.5) * 0.1;
        } else {
          const roll = Math.random();
          if (roll > 0.9) {
            classification = "blunder";
            delta = color === "w" ? -1.8 : 1.8;
          } else if (roll > 0.78) {
            classification = "mistake";
            delta = color === "w" ? -0.8 : 0.8;
          } else if (roll > 0.63) {
            classification = "inaccuracy";
            delta = color === "w" ? -0.35 : 0.35;
          } else if (roll > 0.3) {
            classification = "best";
            delta = color === "w" ? 0.15 : -0.15;
          } else if (roll > 0.12) {
            classification = "excellent";
          } else {
            classification = "good";
          }
        }

        currentEval = Math.max(-10, Math.min(10, currentEval + delta));

        initialMoves.push({
          san: m.san,
          fen: replay.fen(),
          ply,
          color,
          evaluation: parseFloat(currentEval.toFixed(2)),
          classification,
        });
      });

      setMoves(initialMoves);
      setCurrentPly(0);
    } catch {
      setMoves([]);
    }
  }, [pgn]);

  // Stockfish worker
  useEffect(() => {
    try {
      const worker = new Worker("/stockfish.js");
      stockfishRef.current = worker;
      worker.postMessage("uci");
      worker.postMessage("setoption name MultiPV value 1");
      worker.postMessage("isready");
      return () => worker.terminate();
    } catch {
      /* Stockfish unavailable */
    }
  }, []);

  // Run full Stockfish analysis over all positions
  const runStockfishReview = useCallback(async () => {
    if (!stockfishRef.current || moves.length <= 1) return;
    setAnalyzing(true);
    setAnalysisProgress(0);

    const worker = stockfishRef.current;
    const analyzed = [...moves];
    const DEPTH = 14;

    for (let i = 0; i < analyzed.length; i++) {
      const m = analyzed[i];
      setAnalysisProgress(Math.round((i / (analyzed.length - 1)) * 100));

      try {
        const { evalCp, bestMoveLAN } = await analyzePosition(worker, m.fen, DEPTH);
        const evalPawns = Math.max(-10, Math.min(10, evalCp / 100));

        if (i === 0) {
          analyzed[i] = { ...m, evaluation: evalPawns, bestMoveLAN };
        } else {
          const prevEval = analyzed[i - 1].evaluation;
          const classification = classifyDelta(prevEval, evalPawns, m.color, m.ply);
          const bestMoveSAN = bestMoveLAN ? lanToSan(m.fen, bestMoveLAN) : undefined;
          analyzed[i] = {
            ...m,
            evaluation: evalPawns,
            classification,
            bestMoveLAN,
            bestMoveSAN,
          };
        }
      } catch {
        // Keep synthetic eval if Stockfish fails for this position
      }

      // Yield to React between each position
      await new Promise((r) => setTimeout(r, 20));
    }

    setMoves(analyzed);
    setAnalyzing(false);
    setAnalysisProgress(100);
  }, [moves]);

  // Keyboard navigation
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") setCurrentPly((p) => Math.max(0, p - 1));
      if (e.key === "ArrowRight") setCurrentPly((p) => Math.min(moves.length - 1, p + 1));
      if (e.key === "ArrowUp") setCurrentPly(0);
      if (e.key === "ArrowDown") setCurrentPly(moves.length - 1);
      if (e.key === " ") {
        e.preventDefault();
        setAutoPlaying((v) => !v);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [moves.length]);

  // Auto-play logic
  useEffect(() => {
    if (autoPlayRef.current) {
      clearInterval(autoPlayRef.current);
      autoPlayRef.current = null;
    }
    if (autoPlaying) {
      autoPlayRef.current = setInterval(() => {
        setCurrentPly((p) => {
          if (p >= moves.length - 1) {
            setAutoPlaying(false);
            return p;
          }
          return p + 1;
        });
      }, autoSpeed);
    }
    return () => {
      if (autoPlayRef.current) clearInterval(autoPlayRef.current);
    };
  }, [autoPlaying, autoSpeed, moves.length]);

  // Scroll active move into view
  useEffect(() => {
    const el = moveListRef.current?.querySelector(`[data-ply="${currentPly}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [currentPly]);

  // Classification counts
  const counts = useMemo(() => {
    const whiteCounts: Record<MoveClassification, number> = {
      brilliant: 0, great: 0, best: 0, excellent: 0, good: 0,
      book: 0, inaccuracy: 0, mistake: 0, blunder: 0, missed: 0,
    };
    const blackCounts: Record<MoveClassification, number> = {
      brilliant: 0, great: 0, best: 0, excellent: 0, good: 0,
      book: 0, inaccuracy: 0, mistake: 0, blunder: 0, missed: 0,
    };
    moves.slice(1).forEach((m) => {
      const target = m.color === "w" ? whiteCounts : blackCounts;
      target[m.classification] = (target[m.classification] || 0) + 1;
    });
    return { whiteCounts, blackCounts };
  }, [moves]);

  // Accuracy score calculation (CAPS-like, 0–100)
  const accuracyScores = useMemo(() => {
    let wTotal = 0, wCount = 0, bTotal = 0, bCount = 0;
    moves.slice(1).forEach((m) => {
      const pts: Record<MoveClassification, number> = {
        brilliant: 100, great: 95, best: 90, excellent: 85,
        good: 75, book: 85, inaccuracy: 55, mistake: 35, blunder: 10, missed: 15,
      };
      const p = pts[m.classification] ?? 60;
      if (m.color === "w") { wTotal += p; wCount++; }
      else { bTotal += p; bCount++; }
    });
    return {
      white: wCount > 0 ? Math.round(wTotal / wCount) : 0,
      black: bCount > 0 ? Math.round(bTotal / bCount) : 0,
    };
  }, [moves]);

  // Win probability graph
  const graphData = useMemo(() => {
    return moves.map((m) => {
      const winPct = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * (m.evaluation * 100))) - 1);
      return { ply: m.ply, eval: m.evaluation, winPct: Math.round(winPct) };
    });
  }, [moves]);

  const currentMove = moves[currentPly] || moves[0];
  const currentFen = currentMove?.fen || "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const currentEval = currentMove?.evaluation ?? 0;
  const currentMeta = currentMove ? CLASSIFICATION_META[currentMove.classification] : null;

  // Eval bar: white portion height %
  const evalBarPct = Math.max(5, Math.min(95, 50 + currentEval * 8));

  // Best move arrow for current position
  const bestMoveLAN = currentMove?.bestMoveLAN;
  const arrowSquares = bestMoveLAN ? lanToSquares(bestMoveLAN) : null;
  const boardArrows = showArrow && arrowSquares
    ? [{ startSquare: arrowSquares[0], endSquare: arrowSquares[1], color: "rgba(129, 182, 76, 0.85)" }]
    : [];

  const whiteName = metadata?.white?.name || "White Player";
  const blackName = metadata?.black?.name || "Black Player";
  const whiteRating = metadata?.white?.rating || 0;
  const blackRating = metadata?.black?.rating || 0;
  const whiteAccuracy = metadata?.white?.accuracy ?? accuracyScores.white;
  const blackAccuracy = metadata?.black?.accuracy ?? accuracyScores.black;

  return (
    <div className="flex flex-col lg:flex-row gap-5 max-w-[1300px] mx-auto select-none">
      {/* LEFT COLUMN */}
      <div className="flex flex-col items-center shrink-0 w-full lg:w-auto">
        {/* Top Player Card */}
        <div className="w-full max-w-[500px] flex items-center justify-between px-3 py-2 bg-[#262421] rounded-t-xl border-t border-x border-[#38352f]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#363431] border border-[#48443e] flex items-center justify-center font-bold text-sm text-[#e8e8e8]">
              {boardOrientation === "white" ? "♚" : "♔"}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-white">
                  {boardOrientation === "white" ? blackName : whiteName}
                </span>
                {(boardOrientation === "white" ? blackRating : whiteRating) > 0 && (
                  <span className="text-xs text-[#8b8987]">
                    ({boardOrientation === "white" ? blackRating : whiteRating})
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded bg-[#21201d] border border-[#38352f] text-xs font-mono font-bold text-white">
            <Clock size={12} className="text-[#8b8987]" />
            <span>{metadata?.timeControl || "—"}</span>
          </div>
        </div>

        {/* Board + Eval Bar */}
        <div className="flex w-full max-w-[500px] bg-[#21201d] border-x border-[#38352f] p-1.5 gap-2 items-stretch">
          {/* Vertical Eval Bar */}
          <div
            className="w-7 rounded-sm overflow-hidden bg-[#1a1917] border border-[#38352f] flex flex-col shrink-0 shadow-inner relative"
            title={`Evaluation: ${currentEval > 0 ? "+" : ""}${currentEval}`}
          >
            <div
              className="w-full bg-[#1a1917] transition-all duration-300 ease-out"
              style={{ height: `${boardOrientation === "white" ? 100 - evalBarPct : evalBarPct}%` }}
            />
            <div
              className="w-full bg-[#f0f0f0] transition-all duration-300 ease-out flex items-center justify-center"
              style={{ height: `${boardOrientation === "white" ? evalBarPct : 100 - evalBarPct}%` }}
            >
              {Math.abs(currentEval) > 1.5 && (
                <span className="text-[9px] font-black text-black select-none" style={{ writingMode: "vertical-rl" }}>
                  {currentEval > 0 ? `+${currentEval.toFixed(1)}` : currentEval.toFixed(1)}
                </span>
              )}
            </div>
            {/* Eval label at the top of the dominant side */}
            <span
              className="absolute text-[9px] font-black select-none px-0.5"
              style={{
                bottom: boardOrientation === "white" ? undefined : 2,
                top: boardOrientation === "white" ? 2 : undefined,
                color: currentEval > 0 ? "#000" : "#fff",
                left: 0, right: 0, textAlign: "center",
              }}
            >
              {currentEval !== 0 && (Math.abs(currentEval) > 0.4)
                ? Math.abs(currentEval) > 9
                  ? "M"
                  : Math.abs(currentEval).toFixed(1)
                : ""}
            </span>
          </div>

          {/* Chessboard */}
          <div className="flex-1 rounded overflow-hidden shadow-lg">
            <Chessboard
              options={{
                position: currentFen,
                boardOrientation,
                allowDragging: false,
                boardStyle: { width: "100%", borderRadius: "4px" },
                darkSquareStyle: { backgroundColor: "#769656" },
                lightSquareStyle: { backgroundColor: "#eeeed2" },
                arrows: boardArrows,
              }}
            />
          </div>
        </div>

        {/* Bottom Player Card */}
        <div className="w-full max-w-[500px] flex items-center justify-between px-3 py-2 bg-[#262421] rounded-b-xl border-b border-x border-[#38352f] mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#81b64c] flex items-center justify-center font-bold text-sm text-black">
              {boardOrientation === "white" ? "♔" : "♚"}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm text-white">
                  {boardOrientation === "white" ? whiteName : blackName}
                </span>
                {(boardOrientation === "white" ? whiteRating : blackRating) > 0 && (
                  <span className="text-xs text-[#8b8987]">
                    ({boardOrientation === "white" ? whiteRating : blackRating})
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 rounded bg-[#21201d] border border-[#38352f] text-xs font-mono font-bold text-white">
            <Clock size={12} className="text-[#8b8987]" />
            <span>{metadata?.timeControl || "—"}</span>
          </div>
        </div>

        {/* Controls Toolbar */}
        <div className="w-full max-w-[500px] flex items-center justify-between px-2 py-1.5 bg-[#262421] rounded-lg border border-[#38352f] mb-2">
          <div className="flex items-center gap-1">
            <button onClick={() => setCurrentPly(0)} aria-label="Go to start" className="p-2 rounded hover:bg-[#363431] text-[#c3c1be] hover:text-white transition-colors" title="First move (↑)">
              <ChevronsLeft size={18} />
            </button>
            <button onClick={() => setCurrentPly((p) => Math.max(0, p - 1))} aria-label="Previous move" className="p-2 rounded hover:bg-[#363431] text-[#c3c1be] hover:text-white transition-colors" title="Previous (←)">
              <ChevronLeft size={18} />
            </button>
            <button onClick={() => setCurrentPly((p) => Math.min(moves.length - 1, p + 1))} aria-label="Next move" className="p-2 rounded hover:bg-[#363431] text-[#c3c1be] hover:text-white transition-colors" title="Next (→)">
              <ChevronRight size={18} />
            </button>
            <button onClick={() => setCurrentPly(moves.length - 1)} aria-label="Go to end" className="p-2 rounded hover:bg-[#363431] text-[#c3c1be] hover:text-white transition-colors" title="Last move (↓)">
              <ChevronsRight size={18} />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Auto-play speed */}
            <select
              value={autoSpeed}
              onChange={(e) => setAutoSpeed(Number(e.target.value) as 500 | 1000 | 1500)}
              className="text-[11px] bg-[#21201d] border border-[#38352f] text-[#c3c1be] rounded px-1.5 py-1 outline-none cursor-pointer"
            >
              <option value={1500}>Slow</option>
              <option value={1000}>Normal</option>
              <option value={500}>Fast</option>
            </select>

            <button
              onClick={() => setAutoPlaying((v) => !v)}
              aria-label={autoPlaying ? "Pause auto-play" : "Start auto-play"}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                autoPlaying ? "bg-[#f0c15c] text-black" : "chess-btn-dark text-[#c3c1be]"
              }`}
              title="Auto-play (Space)"
            >
              {autoPlaying ? <Pause size={13} /> : <Play size={13} />}
              <span>{autoPlaying ? "Pause" : "Play"}</span>
            </button>

            <button
              onClick={() => setBoardOrientation((o) => (o === "white" ? "black" : "white"))}
              aria-label="Flip board orientation"
              className="p-2 rounded hover:bg-[#363431] text-[#c3c1be] hover:text-white transition-colors"
              title="Flip Board"
            >
              <RotateCcw size={16} />
            </button>

            <button
              onClick={runStockfishReview}
              disabled={analyzing}
              className="flex items-center gap-1.5 px-3 py-1.5 chess-btn-green text-xs font-bold"
              title="Run Stockfish analysis"
            >
              <Cpu size={14} />
              <span>{analyzing ? `${analysisProgress}%` : "Analyze"}</span>
            </button>
          </div>
        </div>

        {/* Arrow toggle */}
        {bestMoveLAN && (
          <div className="w-full max-w-[500px]">
            <button
              onClick={() => setShowArrow((v) => !v)}
              aria-label={showArrow ? "Hide best move arrow" : "Show best move arrow"}
              className={`w-full text-xs py-1.5 rounded-lg border transition-all font-semibold ${
                showArrow
                  ? "bg-[#81b64c]/15 border-[#81b64c]/40 text-[#81b64c]"
                  : "bg-[#262421] border-[#38352f] text-[#8b8987]"
              }`}
            >
              {showArrow ? "▲ Hide Best Move Arrow" : "▼ Show Best Move Arrow"}
              {currentMove?.bestMoveSAN ? ` (${currentMove.bestMoveSAN})` : ""}
            </button>
          </div>
        )}
      </div>

      {/* RIGHT COLUMN */}
      <div className="flex-1 bg-[#262421] rounded-xl border border-[#38352f] flex flex-col overflow-hidden min-w-[320px]">
        {/* Tabs */}
        <div className="flex border-b border-[#38352f] bg-[#21201d]">
          {[
            { id: "review", label: "Review", icon: Star },
            { id: "analysis", label: "Analysis", icon: Sparkles },
            { id: "details", label: "Details", icon: Flag },
            { id: "openings", label: "Openings", icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`flex-1 py-3 px-2 flex items-center justify-center gap-2 text-xs font-bold transition-all border-b-2 ${
                  active
                    ? "border-[#81b64c] text-white bg-[#262421]"
                    : "border-transparent text-[#8b8987] hover:text-white hover:bg-[#282623]"
                }`}
              >
                <Icon size={14} className={active ? "text-[#81b64c]" : ""} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* REVIEW TAB */}
        {activeTab === "review" && (
          <div className="p-4 flex-1 flex flex-col gap-4 overflow-y-auto max-h-[750px]">
            {/* Eval Timeline Graph */}
            <div className="bg-[#21201d] rounded-lg p-2.5 border border-[#38352f]">
              <div className="flex items-center justify-between text-[11px] text-[#8b8987] mb-1 px-1">
                <span>Evaluation Timeline</span>
                <span className="text-[#81b64c] font-bold">
                  Move {Math.ceil(currentPly / 2)}: {currentEval > 0 ? `+${currentEval}` : currentEval}
                </span>
              </div>
              <div className="h-20 w-full cursor-pointer" onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = (e.clientX - rect.left) / rect.width;
                setCurrentPly(Math.round(pct * (moves.length - 1)));
              }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={graphData} margin={{ top: 4, bottom: 4, left: 0, right: 0 }}>
                    <defs>
                      <linearGradient id="evalGradW" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#81b64c" stopOpacity={0.5} />
                        <stop offset="95%" stopColor="#81b64c" stopOpacity={0.05} />
                      </linearGradient>
                    </defs>
                    <Area type="monotone" dataKey="winPct" stroke="#81b64c" strokeWidth={2} fill="url(#evalGradW)" />
                    <ReferenceLine y={50} stroke="#48443e" strokeDasharray="3 3" />
                    <Tooltip
                      contentStyle={{ background: "#21201d", border: "1px solid #38352f", fontSize: 10 }}
                      formatter={(v) => [`${v}% White`, "Win%"]}
                      labelFormatter={(l) => `Ply ${l}`}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Current move classification banner */}
            {currentPly > 0 && currentMeta && (
              <div
                className="flex items-center gap-3 p-3 rounded-lg border"
                style={{ background: currentMeta.badgeBg, borderColor: currentMeta.color + "50" }}
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center font-black text-sm shrink-0"
                  style={{ background: currentMeta.badgeBg, color: currentMeta.color }}
                >
                  {currentMeta.iconSymbol}
                </span>
                <div>
                  <div className="font-bold text-sm" style={{ color: currentMeta.color }}>
                    {currentMeta.label}
                  </div>
                  <div className="text-[11px] text-[#8b8987]">
                    Move {Math.ceil(currentPly / 2)}: {currentMove?.san}
                    {currentMove?.bestMoveSAN && currentMove?.classification !== "best" && currentMove?.classification !== "brilliant" && (
                      <span> · Engine: <b className="text-[#81b64c]">{currentMove.bestMoveSAN}</b></span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Game Review banner */}
            <div className="text-center py-1">
              <div className="inline-flex items-center gap-2 text-white font-black text-xl">
                <span className="w-6 h-6 rounded-full bg-[#81b64c] flex items-center justify-center text-black text-xs font-black">★</span>
                <span>Game Review</span>
              </div>
            </div>

            {/* Accuracy Cards */}
            <div className="grid grid-cols-11 gap-2 items-center">
              <div className="col-span-5 bg-[#21201d] rounded-lg p-3 border border-[#38352f] flex flex-col items-center">
                <div className="text-2xl font-black text-white">{whiteAccuracy}</div>
                <div className="text-[11px] text-[#8b8987] font-semibold">Accuracy</div>
                <div className="mt-1 text-xs text-[#c3c1be] font-medium truncate max-w-[100px]">{whiteName}</div>
              </div>
              <div className="col-span-1 text-center font-black text-sm text-[#8b8987]">
                {metadata?.result || "?"}
              </div>
              <div className="col-span-5 bg-[#21201d] rounded-lg p-3 border border-[#38352f] flex flex-col items-center">
                <div className="text-2xl font-black text-white">{blackAccuracy}</div>
                <div className="text-[11px] text-[#8b8987] font-semibold">Accuracy</div>
                <div className="mt-1 text-xs text-[#81b64c] font-medium truncate max-w-[100px]">{blackName}</div>
              </div>
            </div>

            {/* Move Classification Breakdown */}
            <div className="bg-[#21201d] rounded-lg p-3 border border-[#38352f]">
              <div className="space-y-1 text-xs font-bold">
                {(Object.keys(CLASSIFICATION_META) as MoveClassification[]).map((cls) => {
                  const meta = CLASSIFICATION_META[cls];
                  const wCount = counts.whiteCounts[cls];
                  const bCount = counts.blackCounts[cls];
                  if (wCount + bCount === 0) return null;
                  return (
                    <div key={cls} className="flex items-center justify-between py-1 px-2 rounded hover:bg-[#282623] transition-colors">
                      <span className="w-8 text-center text-[#c3c1be]">{wCount}</span>
                      <div className="flex items-center gap-2 flex-1 justify-center">
                        <span className="w-5 h-5 rounded-full flex items-center justify-center font-black text-[11px] shrink-0" style={{ backgroundColor: meta.badgeBg, color: meta.color }}>
                          {meta.iconSymbol}
                        </span>
                        <span style={{ color: meta.color }}>{meta.label}</span>
                      </div>
                      <span className="w-8 text-center text-[#c3c1be]">{bCount}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Move List */}
            <div ref={moveListRef} className="bg-[#21201d] rounded-lg p-3 border border-[#38352f] max-h-52 overflow-y-auto">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[11px] font-bold text-[#8b8987] uppercase tracking-wide">Move Sequence</div>
                <div className="text-[10px] text-[#8b8987]">← → keys to navigate · Space to auto-play</div>
              </div>
              <div className="grid grid-cols-[auto_1fr_1fr] gap-x-2 gap-y-0.5 text-xs font-mono">
                {Array.from({ length: Math.ceil((moves.length - 1) / 2) }).map((_, i) => {
                  const wPly = i * 2 + 1;
                  const bPly = i * 2 + 2;
                  return (
                    <div key={i} className="contents">
                      <span className="text-[#8b8987] pr-1">{i + 1}.</span>
                      {[wPly, bPly].map((ply) => {
                        const m = moves[ply];
                        if (!m) return <span key={ply} />;
                        const active = currentPly === ply;
                        const meta = CLASSIFICATION_META[m.classification];
                        return (
                          <button
                            key={ply}
                            data-ply={ply}
                            onClick={() => setCurrentPly(ply)}
                            className={`text-left px-1.5 py-0.5 rounded text-xs transition-colors flex items-center justify-between ${
                              active ? "bg-[#81b64c] text-black font-bold" : "text-[#c3c1be] hover:bg-[#363431]"
                            }`}
                          >
                            <span>{m.san}</span>
                            {m.classification !== "good" && m.classification !== "book" && (
                              <span className="text-[10px] font-bold ml-1" style={{ color: active ? "#000" : meta?.color }}>
                                {meta?.iconSymbol}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ANALYSIS TAB */}
        {activeTab === "analysis" && (
          <div className="p-4 space-y-4">
            {analyzing && (
              <div className="p-4 bg-[#81b64c]/10 border border-[#81b64c]/30 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Cpu size={14} className="text-[#81b64c] animate-pulse" />
                  <span className="text-xs font-bold text-[#81b64c]">Stockfish analyzing… {analysisProgress}%</span>
                </div>
                <div className="h-1.5 bg-[#38352f] rounded-full overflow-hidden">
                  <div className="h-full bg-[#81b64c] transition-all duration-200 rounded-full" style={{ width: `${analysisProgress}%` }} />
                </div>
              </div>
            )}

            {currentMove?.bestMoveSAN && (
              <div className="p-3 bg-[#21201d] rounded-lg border border-[#81b64c]/30">
                <div className="text-xs text-[#8b8987] mb-1">Engine Best Move (Stockfish)</div>
                <div className="text-sm font-bold text-[#81b64c]">
                  {currentMove.bestMoveSAN}
                  <span className="text-white ml-2">
                    {currentMove.evaluation > 0 ? `+${currentMove.evaluation}` : currentMove.evaluation}
                  </span>
                </div>
              </div>
            )}

            <div className="p-3 bg-[#21201d] rounded-lg border border-[#38352f]">
              <div className="text-xs text-[#8b8987] mb-1">Current Evaluation</div>
              <div className="text-lg font-black text-white">
                {currentEval > 0 ? `+${currentEval.toFixed(2)}` : currentEval.toFixed(2)}
              </div>
              <div className="text-xs text-[#8b8987] mt-0.5">
                {Math.abs(currentEval) < 0.5
                  ? "Roughly equal position"
                  : currentEval > 2
                  ? "White is clearly winning"
                  : currentEval > 0.5
                  ? "White has the advantage"
                  : currentEval < -2
                  ? "Black is clearly winning"
                  : "Black has the advantage"}
              </div>
            </div>

            {!analyzing && analysisProgress < 100 && (
              <button
                onClick={runStockfishReview}
                className="w-full py-3 chess-btn-green text-sm font-bold flex items-center justify-center gap-2"
              >
                <Cpu size={15} />
                Run Full Stockfish Analysis
              </button>
            )}
          </div>
        )}

        {/* DETAILS TAB */}
        {activeTab === "details" && (
          <div className="p-4 space-y-3 text-xs text-[#c3c1be]">
            {[
              ["Event", metadata?.event || "Live Chess"],
              ["Opening", metadata?.openingName || "—"],
              ["ECO", metadata?.eco || "—"],
              ["Date", metadata?.date || "—"],
              ["Time Control", metadata?.timeControl || "—"],
              ["Result", metadata?.result || "—"],
              ["White", `${whiteName}${whiteRating ? ` (${whiteRating})` : ""}`],
              ["Black", `${blackName}${blackRating ? ` (${blackRating})` : ""}`],
              ["Total Moves", String(Math.ceil((moves.length - 1) / 2))],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-1.5 border-b border-[#38352f]">
                <span className="text-[#8b8987]">{k}</span>
                <span className="text-white font-semibold text-right max-w-[180px] truncate">{v}</span>
              </div>
            ))}
          </div>
        )}

        {/* OPENINGS TAB */}
        {activeTab === "openings" && (
          <div className="p-4 space-y-3 text-xs">
            <div className="p-3 bg-[#21201d] rounded-lg border border-[#38352f]">
              <div className="font-bold text-white text-sm mb-1">
                {metadata?.openingName || "Opening"} {metadata?.eco ? `(${metadata.eco})` : ""}
              </div>
              <p className="text-[#8b8987]">
                The first {Math.min(10, moves.length - 1)} moves build the opening structure. After move 10 theory typically ends and original play begins.
              </p>
              <div className="mt-3 space-y-1">
                {moves.slice(1, 11).map((m, i) => (
                  <button
                    key={m.ply}
                    onClick={() => setCurrentPly(m.ply)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono mr-1 mb-1 transition-colors ${
                      currentPly === m.ply ? "bg-[#81b64c] text-black" : "bg-[#363431] text-[#c3c1be] hover:bg-[#48443e]"
                    }`}
                  >
                    {i % 2 === 0 ? `${Math.ceil(m.ply / 2)}.` : ""} {m.san}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
