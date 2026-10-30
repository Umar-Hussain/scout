"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { Chessboard } from "react-chessboard";
import { Chess } from "chess.js";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronsLeft,
  RotateCcw,
  ExternalLink,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { OpeningTreeBuilder } from "@/lib/openingTree";
import type { RawGame } from "@/lib/fetchGames";

interface Props {
  games: RawGame[];
  targetUser: string;
  source: string;
}

export function OpeningTreeView({ games, targetUser, source }: Props) {
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  // Separate FEN state so board updates instantly on drop without waiting for tree
  // react-chessboard v5 requires a real FEN — "start" is parsed as a FEN and crashes
  const [displayFen, setDisplayFen] = useState(
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
  );
  const [colorFilter, setColorFilter] = useState<"both" | "white" | "black">("both");
  const [speedFilter, setSpeedFilter] = useState<string>("all");
  const [boardOrientation, setBoardOrientation] = useState<"white" | "black">("white");
  const [activeTab, setActiveTab] = useState<"moves" | "games">("moves");
  const [highlightedMove, setHighlightedMove] = useState<string | null>(null);
  const [boardSize, setBoardSize] = useState<"sm" | "md" | "lg">("md");
  const [fullscreen, setFullscreen] = useState(false);
  const BOARD_SIZES = { sm: 340, md: 460, lg: 580 };

  // Persistent chess instance — mutated incrementally, never rebuilt from scratch
  const chessRef = useRef(new Chess());
  const prevHistoryRef = useRef<string[]>([]);

  function syncChess(next: string[]) {
    const prev = prevHistoryRef.current;
    let common = 0;
    while (common < prev.length && common < next.length && prev[common] === next[common]) common++;
    if (common < prev.length) {
      const c = new Chess();
      for (let i = 0; i < common; i++) try { c.move(next[i]); } catch { break; }
      chessRef.current = c;
    }
    for (let i = common; i < next.length; i++) try { chessRef.current.move(next[i]); } catch { break; }
    prevHistoryRef.current = next;
  }

  const isWhiteTurn = useMemo(() => {
    syncChess(moveHistory);
    return chessRef.current.turn() === "w";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moveHistory]);

  // Filter + tree — expensive, runs async after board already updated
  const filteredGames = useMemo(() =>
    games.filter(g => speedFilter === "all" || !g.speed || g.speed.toLowerCase().includes(speedFilter)),
    [games, speedFilter]
  );
  const treeBuilder = useMemo(() =>
    new OpeningTreeBuilder(filteredGames, targetUser, colorFilter),
    [filteredGames, targetUser, colorFilter]
  );
  const currentPosition = useMemo(() =>
    treeBuilder.getPositionData(moveHistory),
    [treeBuilder, moveHistory]
  );

  useEffect(() => {
    if (colorFilter === "black") setBoardOrientation("black");
    if (colorFilter === "white") setBoardOrientation("white");
  }, [colorFilter]);

  // Keep displayFen in sync with moveHistory
  useEffect(() => {
    setDisplayFen(currentPosition.fen);
  }, [currentPosition.fen]);

  function playMove(san: string) {
    setMoveHistory(prev => [...prev, san]);
  }
  function goBack() { setMoveHistory(prev => prev.slice(0, -1)); }
  function goToStart() { setMoveHistory([]); }
  function goToMove(i: number) { setMoveHistory(prev => prev.slice(0, i + 1)); }

  // Board drop — update FEN instantly, then commit to history
  function onPieceDrop(from: string, to: string): boolean {
    try {
      // Clone current state to test the move
      const testChess = new Chess(chessRef.current.fen());
      const move = testChess.move({ from, to, promotion: "q" });
      if (!move) return false;
      // Update display immediately (no lag)
      setDisplayFen(testChess.fen());
      // Then commit to history (triggers tree recompute in background)
      setMoveHistory(prev => [...prev, move.san]);
      return true;
    } catch { return false; }
  }

  const arrows = useMemo(() =>
    currentPosition.candidateMoves.map(m => ({
      startSquare: m.from,
      endSquare: m.to,
      color: highlightedMove === m.san
        ? "rgba(56,151,240,0.95)"
        : m.playerWinPct > 55
          ? "rgba(129,182,76,0.8)"
          : m.playerWinPct < 40
            ? "rgba(250,65,45,0.8)"
            : "rgba(240,193,92,0.8)",
    })),
    [currentPosition.candidateMoves, highlightedMove]
  );

  const boardPx = fullscreen
    ? Math.min((typeof window !== "undefined" ? window.innerWidth : 1200) * 0.55, 720)
    : BOARD_SIZES[boardSize];

  return (
    <div className={
      fullscreen
        ? "fixed inset-0 z-50 overflow-auto flex items-start justify-center p-4 pt-8"
        : "w-full"
    }
      style={fullscreen ? { background: "rgba(22,20,18,0.97)" } : {}}
    >
      <div className="flex flex-col lg:flex-row gap-4 w-full">

        {/* ── LEFT: BOARD ────────────────────────────────────────── */}
        <div className="flex flex-col gap-3 shrink-0" style={{ width: fullscreen ? `${boardPx + 24}px` : undefined }}>

          {/* Board card */}
          <div className="bg-[#262421] rounded-2xl border border-[#38352f] shadow-2xl overflow-hidden">
            {/* Top bar */}
            <div className="flex items-center justify-between px-3 py-2 bg-[#21201d] border-b border-[#312e2b] text-xs">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full border ${isWhiteTurn ? "bg-white border-gray-400" : "bg-[#1a1917] border-gray-500"}`} />
                <span className="text-white font-semibold">{isWhiteTurn ? "White to move" : "Black to move"}</span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => setBoardSize(s => s === "md" ? "sm" : s === "lg" ? "md" : s)} disabled={boardSize === "sm"}
                  className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white disabled:opacity-30 transition-colors" title="Smaller">
                  <ZoomOut size={13} />
                </button>
                <button onClick={() => setBoardSize(s => s === "md" ? "lg" : s === "sm" ? "md" : s)} disabled={boardSize === "lg"}
                  className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white disabled:opacity-30 transition-colors" title="Larger">
                  <ZoomIn size={13} />
                </button>
                <button onClick={() => setBoardOrientation(o => o === "white" ? "black" : "white")}
                  className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white transition-colors" title="Flip">
                  <RotateCcw size={13} />
                </button>
                <button onClick={() => setFullscreen(f => !f)}
                  className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white transition-colors ml-0.5" title={fullscreen ? "Exit fullscreen" : "Expand"}>
                  {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                </button>
              </div>
            </div>

            {/* Board — isolation:isolate clips the dragged piece inside this box */}
            <div
              style={{
                width: fullscreen ? `${boardPx}px` : undefined,
                isolation: "isolate",
                overflow: "clip",
                contain: "layout paint",
              }}
              className={fullscreen ? "" : "w-full"}
            >
              <Chessboard
                options={{
                  position: displayFen,
                  boardOrientation,
                  onPieceDrop: ({ sourceSquare, targetSquare }) =>
                    targetSquare ? onPieceDrop(sourceSquare, targetSquare) : false,
                  arrows,
                  boardStyle: { width: "100%" },
                  darkSquareStyle: { backgroundColor: "#769656" },
                  lightSquareStyle: { backgroundColor: "#eeeed2" },
                }}
              />
            </div>

            {/* Legend */}
            <div className="flex items-center justify-around px-3 py-2 bg-[#21201d] border-t border-[#312e2b] text-[11px] text-[#8b8987]">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#81b64c]" /> &gt;55% win</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#f0c15c]" /> 40-55%</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#fa412d]" /> &lt;40%</span>
            </div>
          </div>

          {/* Move line breadcrumb */}
          <div className="bg-[#262421] rounded-xl border border-[#38352f] p-3">
            <div className="text-[10px] font-bold text-[#8b8987] uppercase tracking-wider mb-2">Opening Line</div>
            {moveHistory.length === 0 ? (
              <div className="text-xs text-[#8b8987] text-center py-2">Starting position</div>
            ) : (
              <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                <button onClick={goToStart} className="px-2 py-1 rounded text-xs font-bold text-[#8b8987] hover:text-white">Start</button>
                {moveHistory.map((san, idx) => (
                  <button key={idx} onClick={() => goToMove(idx)}
                    className="px-2 py-1 rounded text-xs font-mono font-bold bg-[#363431] hover:bg-[#81b64c] hover:text-black text-white transition-colors">
                    {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ""}{san}
                  </button>
                ))}
              </div>
            )}
            {/* Nav buttons */}
            <div className="flex gap-2 mt-2.5">
              <button onClick={goToStart} disabled={!moveHistory.length}
                className="flex-1 py-1.5 chess-btn-dark text-xs flex items-center justify-center disabled:opacity-40">
                <ChevronsLeft size={14} />
              </button>
              <button onClick={goBack} disabled={!moveHistory.length}
                className="flex-1 py-1.5 chess-btn-dark text-xs flex items-center justify-center disabled:opacity-40">
                <ChevronLeft size={14} />
              </button>
            </div>
          </div>
        </div>

        {/* ── RIGHT: FILTERS + MOVES/GAMES ───────────────────────── */}
        <div className="flex-1 min-w-0 bg-[#262421] rounded-2xl border border-[#38352f] shadow-2xl flex flex-col overflow-hidden">

          {/* Header with stats */}
          <div className="px-4 py-3 bg-[#21201d] border-b border-[#38352f] flex items-center justify-between">
            <div>
              <span className="text-sm font-black text-white">{targetUser}</span>
              <span className="text-[11px] text-[#8b8987] ml-2">{filteredGames.length} games · depth {moveHistory.length}</span>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#363431] text-[#81b64c]">
              {currentPosition.candidateMoves.length} variations
            </span>
          </div>

          {/* Filters */}
          <div className="px-3 py-2.5 bg-[#21201d] border-b border-[#38352f] flex flex-wrap gap-3 items-center">
            {/* Color */}
            <div className="flex bg-[#2c2a26] p-0.5 rounded-lg border border-[#38352f] text-xs font-bold">
              {(["both", "white", "black"] as const).map(c => (
                <button key={c} onClick={() => setColorFilter(c)}
                  className={`px-2.5 py-1 rounded-md transition-all capitalize ${colorFilter === c ? "bg-[#81b64c] text-white" : "text-[#8b8987] hover:text-white"}`}>
                  {c}
                </button>
              ))}
            </div>
            {/* Speed */}
            <div className="flex bg-[#2c2a26] p-0.5 rounded-lg border border-[#38352f] text-xs font-bold">
              {["all", "bullet", "blitz", "rapid"].map(s => (
                <button key={s} onClick={() => setSpeedFilter(s)}
                  className={`px-2 py-1 rounded-md transition-all capitalize ${speedFilter === s ? "bg-[#363431] text-[#81b64c]" : "text-[#8b8987] hover:text-white"}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex border-b border-[#38352f]">
            <button onClick={() => setActiveTab("moves")}
              className={`flex-1 py-2.5 text-xs font-bold border-b-2 transition-colors ${activeTab === "moves" ? "border-[#81b64c] text-white" : "border-transparent text-[#8b8987] hover:text-white"}`}>
              Moves ({currentPosition.candidateMoves.length})
            </button>
            <button onClick={() => setActiveTab("games")}
              className={`flex-1 py-2.5 text-xs font-bold border-b-2 transition-colors ${activeTab === "games" ? "border-[#81b64c] text-white" : "border-transparent text-[#8b8987] hover:text-white"}`}>
              Games ({currentPosition.recentGames.length})
            </button>
          </div>

          {/* Moves table */}
          {activeTab === "moves" && (
            <div className="flex-1 overflow-y-auto">
              {currentPosition.candidateMoves.length === 0 ? (
                <div className="p-8 text-center">
                  <div className="text-sm font-bold text-white mb-1">End of repertoire</div>
                  <p className="text-xs text-[#8b8987] mb-3">No games past this position.</p>
                  <button onClick={goBack} className="px-4 py-1.5 chess-btn-dark text-xs">Go Back</button>
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#21201d] text-[#8b8987] border-b border-[#38352f] sticky top-0">
                      <th className="py-2.5 px-3 font-bold">Move</th>
                      <th className="py-2.5 px-2 font-bold text-center">Games</th>
                      <th className="py-2.5 px-3 font-bold">W / D / L</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#312e2b]">
                    {currentPosition.candidateMoves.map(m => (
                      <tr key={m.san}
                        onClick={() => playMove(m.san)}
                        onMouseEnter={() => setHighlightedMove(m.san)}
                        onMouseLeave={() => setHighlightedMove(null)}
                        className={`cursor-pointer transition-colors ${highlightedMove === m.san ? "bg-[#363431]" : "hover:bg-[#2c2a26]"}`}>
                        <td className="py-2.5 px-3 font-mono font-bold text-white">
                          <span className="text-sm">{m.san}</span>
                          {m.playerWinPct < 35 && <span className="ml-1 text-[#fa412d] text-[10px]">⚠</span>}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <div className="font-bold text-white">{m.gamesCount}</div>
                          <div className="text-[10px] text-[#8b8987]">{m.frequencyPct}%</div>
                        </td>
                        <td className="py-2.5 px-3 min-w-[140px]">
                          <div className="flex justify-between text-[11px] mb-1">
                            <span className="text-[#81b64c] font-bold">{m.whiteWinPct}%</span>
                            <span className="text-[#8b8987]">{m.drawPct}%</span>
                            <span className="text-[#fa412d] font-bold">{m.blackWinPct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full overflow-hidden flex bg-[#1a1917]">
                            <div style={{ width: `${m.whiteWinPct}%` }} className="bg-[#81b64c]" />
                            <div style={{ width: `${m.drawPct}%` }} className="bg-[#6b6862]" />
                            <div style={{ width: `${m.blackWinPct}%` }} className="bg-[#fa412d]" />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Games list */}
          {activeTab === "games" && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {currentPosition.recentGames.map(g => {
                const isW = g.white.toLowerCase() === targetUser.toLowerCase();
                const won = (isW && g.result === "1-0") || (!isW && g.result === "0-1");
                const drew = g.result === "1/2-1/2";
                return (
                  <div key={g.id} className="p-3 bg-[#21201d] rounded-xl border border-[#38352f] flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-white">{g.white} <span className="text-[#8b8987] font-normal">vs</span> {g.black}</div>
                      <div className="text-[10px] text-[#8b8987] mt-0.5">{g.date || "Recent"} · <b className="text-white">{g.result}</b></div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${won ? "bg-[#81b64c]/20 text-[#81b64c]" : drew ? "bg-[#6b6862]/20 text-[#8b8987]" : "bg-[#fa412d]/20 text-[#fa412d]"}`}>
                        {won ? "WON" : drew ? "DRAW" : "LOST"}
                      </span>
                      <Link href="/game" className="px-2.5 py-1 chess-btn-dark text-[11px] flex items-center gap-1">
                        <ExternalLink size={11} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
