/**
 * Parses PGN games and builds an opponent scouting report.
 * Uses chess.js to walk move trees and extract opening lines.
 */

import { Chess } from "chess.js";
import type { RawGame } from "./fetchGames";

export interface OpeningLine {
  eco?: string;
  name: string;
  moves: string; // e.g. "e4 e5 Nf3 Nc6"
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  avgDeviationPly: number; // avg ply where they leave theory
}

export interface ScoutReport {
  username: string;
  source: string;
  totalGames: number;
  asWhite: OpeningLine[];
  asBlack: OpeningLine[];
  suggestedLines: SuggestedLine[];
  blunderOpenings: OpeningLine[];
  accuracy?: number;
}

export interface SuggestedLine {
  playAs: "white" | "black";
  againstLine: string;
  suggestion: string;
  reason: string;
  opponentWinRate: number;
}

// Known openings dictionary (ECO A-E key lines, simplified)
const OPENING_BOOK: Record<string, string> = {
  "e4": "King's Pawn",
  "e4 e5": "Open Game",
  "e4 e5 Nf3": "King's Knight",
  "e4 e5 Nf3 Nc6": "King's Knight",
  "e4 e5 Nf3 Nc6 Bb5": "Ruy Lopez",
  "e4 e5 Nf3 Nc6 Bc4": "Italian Game",
  "e4 e5 Nf3 Nc6 d4": "Scotch Game",
  "e4 e5 Nf3 Nf6": "Petrov Defense",
  "e4 c5": "Sicilian Defense",
  "e4 c5 Nf3 d6": "Sicilian Najdorf (pre)",
  "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6": "Sicilian Najdorf",
  "e4 c5 Nf3 Nc6": "Sicilian Kan/Paulsen area",
  "e4 c5 Nf3 e6": "Sicilian Kan",
  "e4 e6": "French Defense",
  "e4 e6 d4 d5": "French Defense",
  "e4 e6 d4 d5 Nc3": "French Classical",
  "e4 e6 d4 d5 e5": "French Advance",
  "e4 c6": "Caro-Kann Defense",
  "e4 c6 d4 d5": "Caro-Kann",
  "e4 d5": "Scandinavian Defense",
  "e4 g6": "Modern Defense",
  "d4": "Queen's Pawn",
  "d4 d5": "Queen's Gambit area",
  "d4 d5 c4": "Queen's Gambit",
  "d4 d5 c4 e6": "Queen's Gambit Declined",
  "d4 d5 c4 dxc4": "Queen's Gambit Accepted",
  "d4 Nf6": "Indian Defenses",
  "d4 Nf6 c4 e6": "Nimzo/Queen's Indian area",
  "d4 Nf6 c4 e6 Nc3 Bb4": "Nimzo-Indian Defense",
  "d4 Nf6 c4 g6": "King's Indian Defense",
  "d4 Nf6 c4 g6 Nc3 Bg7 e4": "King's Indian Defense",
  "d4 Nf6 c4 c5": "Benoni Defense",
  "d4 f5": "Dutch Defense",
  "c4": "English Opening",
  "Nf3": "Reti Opening",
  "g3": "King's Fianchetto",
  "b3": "Nimzo-Larsen Attack",
  "f4": "Bird's Opening",
};

function getOpeningName(moves: string[]): string {
  // Try longest prefix match in the book
  for (let len = Math.min(moves.length, 10); len >= 1; len--) {
    const key = moves.slice(0, len).join(" ");
    if (OPENING_BOOK[key]) return OPENING_BOOK[key];
  }
  return moves.length > 0 ? `${moves[0]} lines` : "Unknown";
}

function getOpeningKey(moves: string[]): string {
  // Group by first 4-6 moves as key
  return moves.slice(0, 6).join(" ");
}

/**
 * Walk a PGN and return san moves up to maxPly.
 */
function extractMoves(pgn: string, maxPly = 12): string[] {
  try {
    const chess = new Chess();
    chess.loadPgn(pgn);
    const history = chess.history();
    return history.slice(0, maxPly);
  } catch {
    return [];
  }
}

function getResult(
  game: RawGame,
  username: string
): "win" | "loss" | "draw" {
  const isWhite = game.white.toLowerCase() === username.toLowerCase();
  if (game.result === "1/2-1/2") return "draw";
  if (game.result === "1-0") return isWhite ? "win" : "loss";
  return isWhite ? "loss" : "win";
}

export function buildScoutReport(
  games: RawGame[],
  username: string,
  source: string
): ScoutReport {
  const whiteMap = new Map<string, OpeningLine & { deviationPlys: number[] }>();
  const blackMap = new Map<string, OpeningLine & { deviationPlys: number[] }>();

  for (const game of games) {
    const isWhite = game.white.toLowerCase() === username.toLowerCase();
    const isBlack = game.black.toLowerCase() === username.toLowerCase();
    if (!isWhite && !isBlack) continue;

    const moves = extractMoves(game.pgn, 12);
    if (moves.length === 0) continue;

    const key = getOpeningKey(moves);
    const name = getOpeningName(moves);
    const result = getResult(game, username);

    // Estimate deviation ply: where their moves leave common paths
    // (simplified: use actual move count capped at 10)
    const deviationPly = Math.min(moves.length, 10);

    const map = isWhite ? whiteMap : blackMap;
    if (!map.has(key)) {
      map.set(key, {
        name,
        moves: key,
        games: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        winRate: 0,
        avgDeviationPly: 0,
        deviationPlys: [],
      });
    }
    const entry = map.get(key)!;
    entry.games++;
    if (result === "win") entry.wins++;
    else if (result === "loss") entry.losses++;
    else entry.draws++;
    entry.deviationPlys.push(deviationPly);
  }

  function finalise(
    map: Map<string, OpeningLine & { deviationPlys: number[] }>
  ): OpeningLine[] {
    return Array.from(map.values())
      .map((e) => ({
        name: e.name,
        moves: e.moves,
        games: e.games,
        wins: e.wins,
        losses: e.losses,
        draws: e.draws,
        winRate: e.games > 0 ? Math.round((e.wins / e.games) * 100) : 0,
        avgDeviationPly:
          e.deviationPlys.length > 0
            ? Math.round(
                e.deviationPlys.reduce((a, b) => a + b, 0) /
                  e.deviationPlys.length
              )
            : 0,
      }))
      .sort((a, b) => b.games - a.games)
      .slice(0, 12);
  }

  const asWhite = finalise(whiteMap);
  const asBlack = finalise(blackMap);

  // Blunder openings: lines where win rate < 35% and at least 3 games
  const blunderOpenings = [...asWhite, ...asBlack]
    .filter((l) => l.games >= 3 && l.winRate < 35)
    .sort((a, b) => a.winRate - b.winRate)
    .slice(0, 5);

  // Suggest lines to play against opponent
  const suggestedLines: SuggestedLine[] = [];

  for (const line of asBlack.filter((l) => l.games >= 3 && l.winRate < 40)) {
    suggestedLines.push({
      playAs: "white",
      againstLine: line.name,
      suggestion: line.moves.split(" ").slice(0, 2).join(" "),
      reason: `Opponent wins only ${line.winRate}% in ${line.name} as black (${line.games} games)`,
      opponentWinRate: line.winRate,
    });
  }
  for (const line of asWhite.filter((l) => l.games >= 3 && l.winRate < 40)) {
    suggestedLines.push({
      playAs: "black",
      againstLine: line.name,
      suggestion: line.moves.split(" ").slice(0, 2).join(" "),
      reason: `Opponent wins only ${line.winRate}% in ${line.name} as white (${line.games} games)`,
      opponentWinRate: line.winRate,
    });
  }

  return {
    username,
    source,
    totalGames: games.length,
    asWhite,
    asBlack,
    suggestedLines: suggestedLines.slice(0, 6),
    blunderOpenings,
  };
}
