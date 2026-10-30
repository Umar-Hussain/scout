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
  Maximize2,
  Minimize2,
  List,
  Flag,
  Info,
} from "lucide-react";
import { OpeningTreeBuilder } from "@/lib/openingTree";
import type { RawGame } from "@/lib/fetchGames";

interface Props {
  games: RawGame[];
  targetUser: string;
  source: string;
}

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// Board takes this share of the fitted height; never overflows the page
const BOARD_ZOOMS = { sm: 0.65, md: 0.8, lg: 1 } as const;

// Vertical space consumed by everything other than the board itself:
// page padding + header card + search card + board card chrome + breadcrumb card
const NORMAL_PAGE_CHROME_PX = 585;
const FULLSCREEN_CHROME_PX = 235;

/** Win / draw / loss counts rendered inside a single proportional bar. */
function ResultsBar({ white, draw, black }: { white: number; draw: number; black: number }) {
  const total = Math.max(1, white + draw + black);
  const segments = [
    { count: white, className: "bg-[#e9e7e2] text-[#1a1917]" },
    { count: draw, className: "bg-[#7d7a75] text-white" },
    { count: black, className: "bg-[#141312] text-[#e9e7e2] ring-1 ring-inset ring-[#3d3a34]" },
  ];
  return (
    <div className="flex h-[18px] w-full overflow-hidden rounded-[3px] text-[10px] font-bold leading-none">
      {segments.map((s, i) => {
        if (s.count === 0) return null;
        const pct = (s.count / total) * 100;
        return (
          <div
            key={i}
            className={`flex items-center justify-center ${s.className}`}
            style={{ width: `${pct}%` }}
          >
            {/* Numbers vanish below a legible segment width */}
            {pct >= 13 && <span>{s.count}</span>}
          </div>
        );
      })}
    </div>
  );
}

export function OpeningTreeView({ games, targetUser, source }: Props) {
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  // Separate FEN state so board updates instantly on drop without waiting for tree
  const [displayFen, setDisplayFen] = useState(START_FEN);
  const [colorFilter, setColorFilter] = useState<"both" | "white" | "black">("both");
  const [speedFilter, setSpeedFilter] = useState<string>("all");
  const [boardOrientation, setBoardOrientation] = useState<"white" | "black">("white");
  const [activeTab, setActiveTab] = useState<"moves" | "games">("moves");
  const [highlightedMove, setHighlightedMove] = useState<string | null>(null);
  const [boardSize, setBoardSize] = useState<"sm" | "md" | "lg">("lg");
  const [fullscreen, setFullscreen] = useState(false);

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

  // Game count for the current color+speed selection (shown in the panel header)
  const shownGameCount = useMemo(() => {
    if (colorFilter === "both") return filteredGames.length;
    const u = targetUser.toLowerCase();
    return filteredGames.filter(g =>
      colorFilter === "white"
        ? g.white.toLowerCase() === u
        : g.black.toLowerCase() === u
    ).length;
  }, [filteredGames, colorFilter, targetUser]);

  useEffect(() => {
    if (colorFilter === "black") setBoardOrientation("black");
    if (colorFilter === "white") setBoardOrientation("white");
  }, [colorFilter]);

  // Keep displayFen in sync with moveHistory
  useEffect(() => {
    setDisplayFen(currentPosition.fen);
  }, [currentPosition.fen]);

  // Esc exits extended (fullscreen) view
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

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

  const [vp, setVp] = useState(() =>
    typeof window === "undefined"
      ? { w: 1280, h: 900 }
      : { w: window.innerWidth, h: window.innerHeight }
  );
  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const isDesktop = vp.w >= 1024;
  const chrome = fullscreen ? FULLSCREEN_CHROME_PX : NORMAL_PAGE_CHROME_PX;
  const maxBoard = isDesktop ? vp.w * 0.55 : vp.w - 40;
  const boardPx = Math.round(
    Math.max(260, Math.min((vp.h - chrome) * BOARD_ZOOMS[boardSize], maxBoard))
  );
  // 220px = board card chrome (top bar + legend + borders) + breadcrumb card + gap
  const rowHeight = fullscreen ? vp.h - 32 : boardPx + 220;

  // Shared board card (top bar + board + legend)
  const boardCard = (
    <div className="bg-[#262421] rounded-2xl border border-[#38352f] shadow-2xl overflow-hidden flex flex-col shrink-0">
      {/* Top bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#21201d] border-b border-[#312e2b] text-xs shrink-0">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full border ${isWhiteTurn ? "bg-white border-gray-400" : "bg-[#1a1917] border-gray-500"}`} />
          <span className="text-white font-semibold">{isWhiteTurn ? "White to move" : "Black to move"}</span>
        </div>
        <div className="flex items-center gap-1">
          <button onClick={() => setBoardSize(s => s === "lg" ? "md" : s === "md" ? "sm" : s)} disabled={boardSize === "sm"}
            className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white disabled:opacity-30 transition-colors" title="Smaller board">
            <Maximize2 size={13} className="rotate-180" />
          </button>
          <button onClick={() => setBoardSize(s => s === "sm" ? "md" : s === "md" ? "lg" : s)} disabled={boardSize === "lg"}
            className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white disabled:opacity-30 transition-colors" title="Larger board">
            <Maximize2 size={13} />
          </button>
          <button onClick={() => setBoardOrientation(o => o === "white" ? "black" : "white")}
            className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white transition-colors" title="Flip board">
            <RotateCcw size={13} />
          </button>
          <button onClick={() => setFullscreen(f => !f)}
            className="p-1 rounded hover:bg-[#363431] text-[#8b8987] hover:text-white transition-colors ml-0.5"
            title={fullscreen ? "Exit full screen (Esc)" : "Extend to full screen (Esc to exit)"}>
            {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        </div>
      </div>

      {/* Board — square, sized to fit the page without scrolling */}
      <div className="flex items-center justify-center">
        <div
          style={{
            width: "100%",
            aspectRatio: "1 / 1",
            isolation: "isolate",
            overflow: "clip",
            contain: "layout paint",
          }}
        >
          <Chessboard
            options={{
              position: displayFen,
              boardOrientation,
              onPieceDrop: ({ sourceSquare, targetSquare }) =>
                targetSquare ? onPieceDrop(sourceSquare, targetSquare) : false,
              arrows,
              boardStyle: { width: "100%", height: "100%" },
              darkSquareStyle: { backgroundColor: "#769656" },
              lightSquareStyle: { backgroundColor: "#eeeed2" },
            }}
          />
        </div>
      </div>

      {/* Legend — arrow win-rate colours */}
      <div className="flex items-center justify-around gap-3 px-3 py-1 bg-[#21201d] border-t border-[#312e2b] text-[10px] text-[#8b8987] shrink-0">
        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#81b64c]" /> &gt;55% win</span>
        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#f0c15c]" /> 40-55%</span>
        <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[#fa412d]" /> &lt;40%</span>
      </div>
    </div>
  );

  // Move line breadcrumb
  const breadcrumbCard = (
    <div className="bg-[#262421] rounded-xl border border-[#38352f] p-3 shrink-0">
      <div className="text-[10px] font-bold text-[#8b8987] uppercase tracking-wider mb-2">Opening Line</div>
      {moveHistory.length === 0 ? (
        <div className="text-xs text-[#8b8987] text-center py-2">Starting position</div>
      ) : (
        <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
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
  );

  // Right panel: filters + moves/games
  const sidePanel = (
    <div className="flex-1 min-w-0 min-h-0 bg-[#262421] rounded-2xl border border-[#38352f] shadow-2xl flex flex-col overflow-hidden">
      {/* Header with stats */}
      <div className="px-4 py-3 bg-[#21201d] border-b border-[#38352f] flex items-center justify-between shrink-0">
        <div>
          <span className="text-sm font-black text-white">{targetUser}</span>
          <span className="text-[11px] text-[#8b8987] ml-2">{shownGameCount} games · depth {moveHistory.length}</span>
        </div>
        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#363431] text-[#81b64c]">
          {currentPosition.candidateMoves.length} variations
        </span>
      </div>

      {/* Filters */}
      <div className="px-3 py-2.5 bg-[#21201d] border-b border-[#38352f] flex flex-wrap gap-3 items-center shrink-0">
        {/* Color */}
        <div className="flex bg-[#2c2a26] p-0.5 rounded-lg border border-[#38352f] text-xs font-bold">
          {([
            { key: "both", label: "All" },
            { key: "white", label: "As White" },
            { key: "black", label: "As Black" },
          ] as const).map(c => (
            <button key={c.key} onClick={() => setColorFilter(c.key)}
              className={`px-2.5 py-1 rounded-md transition-all ${colorFilter === c.key ? "bg-[#81b64c] text-white" : "text-[#8b8987] hover:text-white"}`}>
              {c.label}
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
      <div className="flex items-center gap-1 px-2 py-1.5 border-b border-[#38352f] shrink-0">
        <button onClick={() => setActiveTab("moves")}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
            activeTab === "moves" ? "bg-[#363431] text-white" : "text-[#8b8987] hover:text-white"}`}>
          <List size={13} className={activeTab === "moves" ? "text-[#81b64c]" : undefined} />
          Moves
          <span className="text-[10px] font-semibold text-[#8b8987]">{currentPosition.candidateMoves.length}</span>
        </button>
        <button onClick={() => setActiveTab("games")}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
            activeTab === "games" ? "bg-[#363431] text-white" : "text-[#8b8987] hover:text-white"}`}>
          <Flag size={13} className={activeTab === "games" ? "text-[#81b64c]" : undefined} />
          Games
          <span className="text-[10px] font-semibold text-[#8b8987]">{currentPosition.recentGames.length}</span>
        </button>
      </div>

      {/* Moves table */}
      {activeTab === "moves" && (
        <div className="flex-1 min-h-0 overflow-y-auto">
          {currentPosition.candidateMoves.length === 0 ? (
            <div className="p-8 text-center">
              <div className="text-sm font-bold text-white mb-1">End of repertoire</div>
              <p className="text-xs text-[#8b8987] mb-3">No games past this position.</p>
              <button onClick={goBack} className="px-4 py-1.5 chess-btn-dark text-xs">Go Back</button>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse table-fixed">
              <thead>
                <tr className="bg-[#21201d] text-[#8b8987] border-b border-[#38352f] sticky top-0">
                  <th className="py-2 pl-3 pr-2 font-bold w-[76px]">Move</th>
                  <th className="py-2 px-2 font-bold w-[72px]">Games</th>
                  <th className="py-2 px-3 font-bold">Results</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#312e2b]">
                {currentPosition.candidateMoves.map(m => (
                  <tr key={m.san}
                    onClick={() => playMove(m.san)}
                    onMouseEnter={() => setHighlightedMove(m.san)}
                    onMouseLeave={() => setHighlightedMove(null)}
                    className={`cursor-pointer transition-colors ${highlightedMove === m.san ? "bg-[#363431]" : "hover:bg-[#2c2a26]"}`}>
                    <td className="py-2 pl-3 pr-2 font-mono font-bold text-white">
                      <span className="text-sm">{m.san}</span>
                      {m.playerWinPct < 35 && (
                        <span className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-[#fa412d] align-middle"
                          title={`Weak for ${targetUser}: ${m.playerWinPct}% wins`} />
                      )}
                    </td>
                    <td className="py-2 px-2">
                      <span className="font-bold text-white tabular-nums">{m.gamesCount}</span>
                      <span className="inline-flex align-middle ml-1 text-[#6b6862]"
                        title={`Played in ${m.frequencyPct}% of ${currentPosition.totalGames} games at this position`}>
                        <Info size={10} />
                      </span>
                    </td>
                    <td className="py-2 px-3">
                      <ResultsBar white={m.whiteWins} draw={m.draws} black={m.blackWins} />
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
        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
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
  );

  if (fullscreen) {
    // Extended view: covers the app sidebar, board + moves fill the window
    return (
      <div
        className="fixed inset-0 z-50 flex gap-4 p-4"
        style={{ background: "rgba(22,20,18,0.98)", width: vp.w, height: vp.h }}
      >
        <div className="flex flex-col gap-3 shrink-0 h-full min-h-0" style={{ width: boardPx }}>
          {boardCard}
          {breadcrumbCard}
        </div>
        {sidePanel}
      </div>
    );
  }

  return (
    <div
      className="w-full flex gap-4"
      style={{
        flexDirection: isDesktop ? "row" : "column",
        height: isDesktop ? rowHeight : undefined,
      }}
    >
      <div
        className="flex flex-col gap-3 shrink-0 min-h-0"
        style={{
          width: isDesktop ? boardPx : undefined,
          height: isDesktop ? "100%" : undefined,
        }}
      >
        {boardCard}
        {breadcrumbCard}
      </div>
      {sidePanel}
    </div>
  );
}
