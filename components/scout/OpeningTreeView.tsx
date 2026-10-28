"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { Chessboard } from "react-chessboard";
import { Chess } from "chess.js";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  RotateCcw,
  BookOpen,
  Filter,
  Download,
  AlertTriangle,
  Flame,
  Search,
  ExternalLink,
  ShieldCheck,
  Zap,
  ArrowRight,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { OpeningTreeBuilder, type TreeNodeMove } from "@/lib/openingTree";
import type { RawGame } from "@/lib/fetchGames";

interface Props {
  games: RawGame[];
  targetUser: string;
  source: string;
}

export function OpeningTreeView({ games, targetUser, source }: Props) {
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [colorFilter, setColorFilter] = useState<"both" | "white" | "black">("both");
  const [speedFilter, setSpeedFilter] = useState<string>("all");
  const [boardOrientation, setBoardOrientation] = useState<"white" | "black">("white");
  const [activeTab, setActiveTab] = useState<"moves" | "games" | "theory">("moves");
  const [highlightedMove, setHighlightedMove] = useState<string | null>(null);
  const [boardSize, setBoardSize] = useState<"sm" | "md" | "lg">("md");
  const [fullscreen, setFullscreen] = useState(false);

  const BOARD_SIZES = { sm: 380, md: 480, lg: 620 };

  // Filter games based on speed/time control
  const filteredGames = useMemo(() => {
    return games.filter((g) => {
      if (speedFilter === "all") return true;
      if (!g.speed) return true;
      return g.speed.toLowerCase().includes(speedFilter.toLowerCase());
    });
  }, [games, speedFilter]);

  // Opening tree builder
  const treeBuilder = useMemo(() => {
    return new OpeningTreeBuilder(filteredGames, targetUser, colorFilter);
  }, [filteredGames, targetUser, colorFilter]);

  // Current position data
  const currentPosition = useMemo(() => {
    return treeBuilder.getPositionData(moveHistory);
  }, [treeBuilder, moveHistory]);

  // Sync orientation with color filter
  useEffect(() => {
    if (colorFilter === "black") setBoardOrientation("black");
    if (colorFilter === "white") setBoardOrientation("white");
  }, [colorFilter]);

  // Keep a single persistent Chess instance — mutate it instead of rebuilding from scratch each render
  const chessRef = useRef<Chess>(new Chess());
  const prevHistoryRef = useRef<string[]>([]);

  // Incrementally sync chessRef to moveHistory
  const currentChess = useMemo(() => {
    const prev = prevHistoryRef.current;
    const next = moveHistory;

    // Find the longest common prefix
    let commonLen = 0;
    while (
      commonLen < prev.length &&
      commonLen < next.length &&
      prev[commonLen] === next[commonLen]
    ) {
      commonLen++;
    }

    // If history shrunk (goBack / goToStart), rebuild only from commonLen
    if (commonLen < prev.length) {
      const c = new Chess();
      for (let i = 0; i < commonLen; i++) {
        try { c.move(next[i]); } catch { break; }
      }
      chessRef.current = c;
    }

    // Play any new moves forward
    for (let i = commonLen; i < next.length; i++) {
      try { chessRef.current.move(next[i]); } catch { break; }
    }

    prevHistoryRef.current = next;
    return chessRef.current;
  }, [moveHistory]);

  const isWhiteTurn = currentChess.turn() === "w";

  // Navigation helpers
  function playMove(san: string) {
    setMoveHistory((prev) => [...prev, san]);
  }

  function goBack() {
    setMoveHistory((prev) => prev.slice(0, -1));
  }

  function goToStart() {
    setMoveHistory([]);
  }

  function goToMove(index: number) {
    setMoveHistory((prev) => prev.slice(0, index + 1));
  }

  // Handle board drag-and-drop
  function onPieceDrop(sourceSquare: string, targetSquare: string): boolean {
    try {
      const move = currentChess.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: "q",
      });
      if (move) {
        playMove(move.san);
        return true;
      }
    } catch {
      // illegal move
    }
    return false;
  }

  // Generate candidate move arrows for the chessboard
  const arrows = useMemo(() => {
    return currentPosition.candidateMoves.map((m) => {
      // Pick arrow color based on player win rate: green for >55%, yellow for 40-55%, red for <40%
      let color = "rgba(129, 182, 76, 0.85)"; // green
      if (m.playerWinPct < 40) color = "rgba(250, 65, 45, 0.85)"; // red
      else if (m.playerWinPct <= 55) color = "rgba(240, 193, 92, 0.85)"; // yellow

      if (highlightedMove === m.san) {
        color = "rgba(56, 151, 240, 0.95)"; // highlighted blue
      }

      return {
        startSquare: m.from,
        endSquare: m.to,
        color,
      };
    });
  }, [currentPosition.candidateMoves, highlightedMove]);

  return (
    <div className={fullscreen
      ? "fixed inset-0 z-50 bg-[#1a1917]/95 overflow-auto p-4 flex items-start justify-center"
      : ""
    }>
    <div className="flex flex-col lg:flex-row gap-4 mx-auto select-none w-full">
      {/* 1. LEFT PANEL: NAVIGATOR & MOVE BREADCRUMBS */}
      <div className="w-full lg:w-52 bg-[#262421] rounded-2xl p-4 border border-[#38352f] shadow-lg flex flex-col justify-between shrink-0">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#38352f] mb-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded bg-[#81b64c] flex items-center justify-center text-black font-black text-xs">
                🌳
              </span>
              <h3 className="font-black text-white text-sm">Navigator</h3>
            </div>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#363431] text-[#81b64c]">
              {currentPosition.totalGames} Games
            </span>
          </div>

          {/* Breadcrumb Move List */}
          <div className="mb-4">
            <div className="text-[10px] font-bold text-[#8b8987] uppercase tracking-wider mb-2">
              Opening Line
            </div>
            {moveHistory.length === 0 ? (
              <div className="p-3 bg-[#21201d] rounded-xl border border-[#38352f] text-xs text-[#8b8987] text-center">
                Starting Position (0 moves)
              </div>
            ) : (
              <div className="flex flex-wrap gap-1 p-2 bg-[#21201d] rounded-xl border border-[#38352f] max-h-48 overflow-y-auto">
                <button
                  onClick={goToStart}
                  className="px-2 py-1 rounded text-xs font-bold text-[#8b8987] hover:text-white"
                >
                  Start
                </button>
                {moveHistory.map((san, idx) => {
                  const moveNumber = Math.floor(idx / 2) + 1;
                  const isWhite = idx % 2 === 0;
                  return (
                    <button
                      key={idx}
                      onClick={() => goToMove(idx)}
                      className="px-2 py-1 rounded text-xs font-mono font-bold bg-[#363431] hover:bg-[#81b64c] hover:text-black text-white transition-colors"
                    >
                      {isWhite ? `${moveNumber}. ` : ""}
                      {san}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Controls */}
          <div className="grid grid-cols-3 gap-1.5 mb-4">
            <button
              onClick={goToStart}
              disabled={moveHistory.length === 0}
              className="py-2 chess-btn-dark text-xs flex items-center justify-center disabled:opacity-40"
              title="Reset to start position"
            >
              <ChevronsLeft size={14} />
            </button>
            <button
              onClick={goBack}
              disabled={moveHistory.length === 0}
              className="py-2 chess-btn-dark text-xs flex items-center justify-center disabled:opacity-40"
              title="Back one move"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              onClick={() => setBoardOrientation((o) => (o === "white" ? "black" : "white"))}
              className="py-2 chess-btn-dark text-xs flex items-center justify-center"
              title="Flip board orientation"
            >
              <RotateCcw size={13} />
            </button>
          </div>

          {/* Position Info Box */}
          <div className="p-3 bg-[#21201d] rounded-xl border border-[#38352f] space-y-1.5 text-xs">
            <div className="flex justify-between text-[#8b8987]">
              <span>Active Turn:</span>
              <span className="font-bold text-white">
                {isWhiteTurn ? "White" : "Black"}
              </span>
            </div>
            <div className="flex justify-between text-[#8b8987]">
              <span>Depth:</span>
              <span className="font-bold text-white">{moveHistory.length} ply</span>
            </div>
            <div className="flex justify-between text-[#8b8987]">
              <span>Branching:</span>
              <span className="font-bold text-[#81b64c]">
                {currentPosition.candidateMoves.length} variations
              </span>
            </div>
          </div>
        </div>

        {/* Scout Summary Pill */}
        <div className="mt-4 pt-3 border-t border-[#38352f] text-[11px] text-[#8b8987]">
          <span>Player: </span>
          <span className="text-white font-bold">{targetUser}</span>
          <span className="block text-[10px] text-[#81b64c]">
            ✓ Live tree generated from {filteredGames.length} games
          </span>
        </div>
      </div>

      {/* 2. CENTER PANEL: INTERACTIVE CHESSBOARD */}
      <div className="flex-1 flex flex-col items-center">
        <div
          className="p-2.5 bg-[#262421] rounded-2xl border border-[#38352f] shadow-2xl space-y-2 transition-all duration-200"
          style={{ width: fullscreen ? "min(92vw, 800px)" : `${BOARD_SIZES[boardSize] + 20}px` }}
        >
          {/* Board top bar */}
          <div className="flex items-center justify-between px-3 py-1.5 bg-[#21201d] rounded-lg border border-[#312e2b] text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isWhiteTurn ? "bg-white border border-gray-400" : "bg-black border border-gray-600"
                }`}
              />
              <span className="text-white font-semibold">
                {isWhiteTurn ? "White to move" : "Black to move"}
              </span>
            </div>
            {/* Size controls */}
            <div className="flex items-center gap-1">
              <button
                onClick={() => setBoardSize((s) => s === "sm" ? "sm" : s === "md" ? "sm" : "md")}
                disabled={boardSize === "sm"}
                className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white disabled:opacity-30 transition-colors"
                title="Smaller board"
              >
                <ZoomOut size={13} />
              </button>
              <button
                onClick={() => setBoardSize((s) => s === "lg" ? "lg" : s === "sm" ? "md" : "lg")}
                disabled={boardSize === "lg"}
                className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white disabled:opacity-30 transition-colors"
                title="Larger board"
              >
                <ZoomIn size={13} />
              </button>
              <button
                onClick={() => setFullscreen((f) => !f)}
                className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white transition-colors ml-1"
                title={fullscreen ? "Exit fullscreen" : "Expand board"}
              >
                {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </button>
            </div>
          </div>

          {/* Chessboard with interactive candidate arrows */}
          <div className="rounded-xl overflow-hidden shadow-inner">
            <Chessboard
              options={{
                position: currentPosition.fen,
                boardOrientation,
                onPieceDrop: ({ sourceSquare, targetSquare }) => {
                  if (!targetSquare) return false;
                  return onPieceDrop(sourceSquare, targetSquare);
                },
                arrows,
                boardStyle: { width: "100%", borderRadius: "8px" },
                darkSquareStyle: { backgroundColor: "#769656" },
                lightSquareStyle: { backgroundColor: "#eeeed2" },
              }}
            />
          </div>

          {/* Quick instruction footer */}
          <div className="flex items-center justify-between px-2 pt-1 text-[11px] text-[#8b8987]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#81b64c]" /> &gt;55% win
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#f0c15c]" /> 40-55%
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#fa412d]" /> &lt;40%
            </span>
          </div>
        </div>
      </div>

      {/* 3. RIGHT PANEL: OPENINGTREE MOVES TABLE & FILTERS */}
      <div className="w-full lg:w-[400px] xl:w-[440px] bg-[#262421] rounded-2xl border border-[#38352f] shadow-2xl flex flex-col overflow-hidden shrink-0">
        {/* Filters Top Bar (Exact OpeningTree style) */}
        <div className="p-3.5 bg-[#21201d] border-b border-[#38352f] space-y-2.5">
          {/* Color Filter: Both | White | Black */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#8b8987] font-bold">Games as:</span>
            <div className="flex bg-[#2c2a26] p-0.5 rounded-lg border border-[#38352f] text-xs font-bold">
              {(["both", "white", "black"] as const).map((color) => (
                <button
                  key={color}
                  onClick={() => setColorFilter(color)}
                  className={`px-3 py-1 rounded-md transition-all capitalize ${
                    colorFilter === color
                      ? "bg-[#81b64c] text-white shadow"
                      : "text-[#8b8987] hover:text-white"
                  }`}
                >
                  {color}
                </button>
              ))}
            </div>
          </div>

          {/* Speed Filter: All | Bullet | Blitz | Rapid */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#8b8987] font-bold">Speed:</span>
            <div className="flex bg-[#2c2a26] p-0.5 rounded-lg border border-[#38352f] text-xs font-bold">
              {["all", "bullet", "blitz", "rapid"].map((speed) => (
                <button
                  key={speed}
                  onClick={() => setSpeedFilter(speed)}
                  className={`px-2.5 py-1 rounded-md transition-all capitalize ${
                    speedFilter === speed
                      ? "bg-[#363431] text-[#81b64c] shadow"
                      : "text-[#8b8987] hover:text-white"
                  }`}
                >
                  {speed}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tab switchers: Moves Table | Games List */}
        <div className="flex border-b border-[#38352f] bg-[#262421]">
          <button
            onClick={() => setActiveTab("moves")}
            className={`flex-1 py-2.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === "moves"
                ? "border-[#81b64c] text-white"
                : "border-transparent text-[#8b8987] hover:text-white"
            }`}
          >
            Opening Moves ({currentPosition.candidateMoves.length})
          </button>
          <button
            onClick={() => setActiveTab("games")}
            className={`flex-1 py-2.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === "games"
                ? "border-[#81b64c] text-white"
                : "border-transparent text-[#8b8987] hover:text-white"
            }`}
          >
            Matching Games ({currentPosition.recentGames.length})
          </button>
        </div>

        {/* TAB 1: OPENINGTREE MOVES TABLE */}
        {activeTab === "moves" && (
          <div className="flex-1 overflow-y-auto max-h-[580px]">
            {currentPosition.candidateMoves.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="text-sm font-bold text-white">End of Repertoire Branch</div>
                <p className="text-xs text-[#8b8987]">
                  No games in {targetUser}'s database continued past this position.
                </p>
                <button
                  onClick={goBack}
                  className="mt-3 px-4 py-1.5 chess-btn-dark text-xs"
                >
                  Go Back One Move
                </button>
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#21201d] text-[#8b8987] border-b border-[#38352f]">
                    <th className="py-2.5 px-3 font-bold">Move</th>
                    <th className="py-2.5 px-2 font-bold text-center">Games</th>
                    <th className="py-2.5 px-3 font-bold">Results (Win / Draw / Loss)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#312e2b]">
                  {currentPosition.candidateMoves.map((m) => {
                    const isHovered = highlightedMove === m.san;
                    return (
                      <tr
                        key={m.san}
                        onClick={() => playMove(m.san)}
                        onMouseEnter={() => setHighlightedMove(m.san)}
                        onMouseLeave={() => setHighlightedMove(null)}
                        className={`cursor-pointer transition-colors ${
                          isHovered ? "bg-[#363431]" : "hover:bg-[#2c2a26]"
                        }`}
                      >
                        {/* Move SAN */}
                        <td className="py-2.5 px-3 font-mono font-bold text-white">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm">{m.san}</span>
                            {m.playerWinPct < 35 && (
                              <span className="text-[10px] text-[#fa412d] font-bold" title="Weak line (<35% win rate)">
                                ⚠
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Games Count & Frequency */}
                        <td className="py-2.5 px-2 text-center">
                          <div className="font-bold text-white">{m.gamesCount}</div>
                          <div className="text-[10px] text-[#8b8987]">{m.frequencyPct}%</div>
                        </td>

                        {/* Tri-color Stacked Results Progress Bar */}
                        <td className="py-2.5 px-3 min-w-[170px]">
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="text-[#81b64c] font-bold">
                              {m.whiteWinPct}%
                            </span>
                            <span className="text-[#8b8987]">
                              {m.drawPct}%
                            </span>
                            <span className="text-[#fa412d] font-bold">
                              {m.blackWinPct}%
                            </span>
                          </div>

                          {/* The OpeningTree Tri-Color Bar */}
                          <div className="h-2 rounded-full overflow-hidden flex bg-[#1a1917]">
                            <div
                              style={{ width: `${m.whiteWinPct}%` }}
                              className="bg-[#81b64c]"
                              title={`White wins: ${m.whiteWins}`}
                            />
                            <div
                              style={{ width: `${m.drawPct}%` }}
                              className="bg-[#6b6862]"
                              title={`Draws: ${m.draws}`}
                            />
                            <div
                              style={{ width: `${m.blackWinPct}%` }}
                              className="bg-[#fa412d]"
                              title={`Black wins: ${m.blackWins}`}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 2: MATCHING GAMES LIST */}
        {activeTab === "games" && (
          <div className="flex-1 overflow-y-auto max-h-[580px] p-3 space-y-2">
            <div className="text-[11px] text-[#8b8987] mb-1">
              Games reaching this line ({currentPosition.recentGames.length}):
            </div>
            {currentPosition.recentGames.map((g) => {
              const isTargetWhite = g.white.toLowerCase() === targetUser.toLowerCase();
              const won =
                (isTargetWhite && g.result === "1-0") ||
                (!isTargetWhite && g.result === "0-1");
              const drew = g.result === "1/2-1/2";

              return (
                <div
                  key={g.id}
                  className="p-3 bg-[#21201d] rounded-xl border border-[#38352f] flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-white flex items-center gap-1.5">
                      <span>{g.white}</span>
                      <span className="text-[10px] text-[#8b8987]">vs</span>
                      <span>{g.black}</span>
                    </div>
                    <div className="text-[10px] text-[#8b8987] mt-0.5">
                      {g.date || "Recent"} · Result: <b className="text-white">{g.result}</b>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        won
                          ? "bg-[#81b64c]/20 text-[#81b64c]"
                          : drew
                          ? "bg-[#6b6862]/20 text-[#8b8987]"
                          : "bg-[#fa412d]/20 text-[#fa412d]"
                      }`}
                    >
                      {won ? "WON" : drew ? "DRAW" : "LOST"}
                    </span>
                    <Link
                      href={`/game`}
                      className="px-2.5 py-1 chess-btn-dark text-[11px] flex items-center gap-1"
                    >
                      <span>Review</span>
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
