/**
 * Player insights: accuracy over time, phase analysis, mistake patterns.
 */

import { Chess } from "chess.js";
import type { RawGame } from "./fetchGames";

export interface PhaseStats {
  opening: number;
  middlegame: number;
  endgame: number;
}

export interface MistakePattern {
  type: string;
  count: number;
  description: string;
}

export interface InsightReport {
  username: string;
  totalGames: number;
  avgGameLength: number;
  openingExitPly: number;
  collapsePhase: keyof PhaseStats;
  phaseStats: PhaseStats; // mistake count per phase
  mistakePatterns: MistakePattern[];
  winStreakMax: number;
  lossStreakMax: number;
  resultsByTimeControl: { label: string; wins: number; losses: number; draws: number }[];
  gamesByMonth: { month: string; games: number; wins: number }[];
}

function getResult(game: RawGame, username: string): "win" | "loss" | "draw" {
  const isWhite = game.white.toLowerCase() === username.toLowerCase();
  if (game.result === "1/2-1/2") return "draw";
  if (game.result === "1-0") return isWhite ? "win" : "loss";
  return isWhite ? "loss" : "win";
}

function classifyTimeControl(tc?: string): string {
  if (!tc) return "Unknown";
  const secs = parseInt(tc.split("+")[0]);
  if (isNaN(secs)) return "Unknown";
  if (secs < 180) return "Bullet";
  if (secs < 600) return "Blitz";
  if (secs < 1800) return "Rapid";
  return "Classical";
}

function countMoves(pgn: string): number {
  try {
    const chess = new Chess();
    chess.loadPgn(pgn);
    return chess.history().length;
  } catch {
    return 0;
  }
}

export function buildInsightReport(
  games: RawGame[],
  username: string
): InsightReport {
  const userGames = games.filter(
    (g) =>
      g.white.toLowerCase() === username.toLowerCase() ||
      g.black.toLowerCase() === username.toLowerCase()
  );

  if (userGames.length === 0) {
    return {
      username,
      totalGames: 0,
      avgGameLength: 0,
      openingExitPly: 0,
      collapsePhase: "opening",
      phaseStats: { opening: 0, middlegame: 0, endgame: 0 },
      mistakePatterns: [],
      winStreakMax: 0,
      lossStreakMax: 0,
      resultsByTimeControl: [],
      gamesByMonth: [],
    };
  }

  // Game lengths
  const lengths = userGames.map((g) => countMoves(g.pgn));
  const avgGameLength = Math.round(
    lengths.reduce((a, b) => a + b, 0) / lengths.length
  );

  // Phase stats: assign losses to phases by game length
  const phaseStats: PhaseStats = { opening: 0, middlegame: 0, endgame: 0 };
  for (let i = 0; i < userGames.length; i++) {
    const g = userGames[i];
    const result = getResult(g, username);
    if (result === "loss") {
      const len = lengths[i];
      if (len < 20) phaseStats.opening++;
      else if (len < 50) phaseStats.middlegame++;
      else phaseStats.endgame++;
    }
  }

  const collapsePhase = (
    Object.entries(phaseStats) as [keyof PhaseStats, number][]
  ).reduce((a, b) => (b[1] > a[1] ? b : a))[0];

  // Streaks
  let winStreak = 0, lossStreak = 0, maxWin = 0, maxLoss = 0;
  for (const g of userGames) {
    const r = getResult(g, username);
    if (r === "win") { winStreak++; lossStreak = 0; }
    else if (r === "loss") { lossStreak++; winStreak = 0; }
    else { winStreak = 0; lossStreak = 0; }
    maxWin = Math.max(maxWin, winStreak);
    maxLoss = Math.max(maxLoss, lossStreak);
  }

  // Time controls
  const tcMap = new Map<string, { wins: number; losses: number; draws: number }>();
  for (const g of userGames) {
    const label = classifyTimeControl(g.timeControl);
    if (!tcMap.has(label)) tcMap.set(label, { wins: 0, losses: 0, draws: 0 });
    const entry = tcMap.get(label)!;
    const r = getResult(g, username);
    if (r === "win") entry.wins++;
    else if (r === "loss") entry.losses++;
    else entry.draws++;
  }
  const resultsByTimeControl = Array.from(tcMap.entries())
    .map(([label, v]) => ({ label, ...v }))
    .sort((a, b) => b.wins + b.losses + b.draws - (a.wins + a.losses + a.draws));

  // Games by month
  const monthMap = new Map<string, { games: number; wins: number }>();
  for (const g of userGames) {
    const month = g.date ? g.date.slice(0, 7) : "Unknown";
    if (!monthMap.has(month)) monthMap.set(month, { games: 0, wins: 0 });
    const entry = monthMap.get(month)!;
    entry.games++;
    if (getResult(g, username) === "win") entry.wins++;
  }
  const gamesByMonth = Array.from(monthMap.entries())
    .map(([month, v]) => ({ month, ...v }))
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-12);

  // Mistake patterns
  const mistakePatterns: MistakePattern[] = [
    {
      type: "Opening Collapse",
      count: phaseStats.opening,
      description: "Games lost in the first 20 moves",
    },
    {
      type: "Middlegame Blunder",
      count: phaseStats.middlegame,
      description: "Games lost between moves 20-50",
    },
    {
      type: "Endgame Slip",
      count: phaseStats.endgame,
      description: "Games lost after move 50",
    },
    {
      type: "Time Scramble Loss",
      count: userGames.filter(
        (g) =>
          classifyTimeControl(g.timeControl) === "Bullet" &&
          getResult(g, username) === "loss"
      ).length,
      description: "Losses in bullet time control",
    },
  ].sort((a, b) => b.count - a.count);

  return {
    username,
    totalGames: userGames.length,
    avgGameLength,
    openingExitPly: 10, // simplified
    collapsePhase,
    phaseStats,
    mistakePatterns,
    winStreakMax: maxWin,
    lossStreakMax: maxLoss,
    resultsByTimeControl,
    gamesByMonth,
  };
}
