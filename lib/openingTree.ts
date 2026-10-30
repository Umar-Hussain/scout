import { Chess } from "chess.js";
import type { RawGame } from "./fetchGames";

export interface TreeNodeMove {
  san: string;
  from: string;
  to: string;
  gamesCount: number;
  frequencyPct: number;
  whiteWins: number;
  blackWins: number;
  draws: number;
  whiteWinPct: number;
  blackWinPct: number;
  drawPct: number;
  playerWinPct: number;
  games: {
    id: string;
    source: string;
    white: string;
    black: string;
    whiteRating?: number;
    blackRating?: number;
    result: string;
    date?: string;
  }[];
}

export interface TreePositionNode {
  fen: string;
  totalGames: number;
  moves: TreeNodeMove[];
}

interface MoveStat {
  san: string;
  from: string;
  to: string;
  games: RawGame[];
  whiteWins: number;
  blackWins: number;
  draws: number;
}

interface IndexedPosition {
  games: RawGame[];
  moves: Map<string, MoveStat>;
}

/**
 * Builds an in-memory Opening Tree from a list of raw games.
 * Positions are indexed by normalized FEN (piece placement + turn +
 * castling + en-passant) so lookups after the initial build are O(1).
 */
export class OpeningTreeBuilder {
  private games: RawGame[];
  private targetPlayer: string;
  private colorFilter: "both" | "white" | "black";
  private index: Map<string, IndexedPosition> | null = null;

  constructor(
    games: RawGame[],
    targetPlayer: string,
    colorFilter: "both" | "white" | "black" = "both"
  ) {
    this.games = games;
    this.targetPlayer = targetPlayer.toLowerCase();
    this.colorFilter = colorFilter;
  }

  /**
   * Normalizes FEN to piece placement, active color, castling, en-passant
   * (drops halfmove and fullmove clock so same position transpositions match).
   */
  private normalizeFen(fen: string): string {
    const parts = fen.split(" ");
    return parts.slice(0, 4).join(" ");
  }

  /**
   * Parses every game once and indexes each reached position with the
   * games that hit it and the move statistics that follow it.
   */
  private buildIndex(): Map<string, IndexedPosition> {
    if (this.index) return this.index;

    const index = new Map<string, IndexedPosition>();
    const startKey = this.normalizeFen(new Chess().fen());
    const root: IndexedPosition = { games: [], moves: new Map() };
    index.set(startKey, root);

    for (const game of this.games) {
      const isWhite = game.white.toLowerCase() === this.targetPlayer;
      const isBlack = game.black.toLowerCase() === this.targetPlayer;

      if (this.colorFilter === "white" && !isWhite) continue;
      if (this.colorFilter === "black" && !isBlack) continue;

      try {
        const gameChess = new Chess();
        if (game.pgn) {
          gameChess.loadPgn(game.pgn);
        } else if (game.moves) {
          for (const m of game.moves.split(" ")) {
            if (m.trim()) gameChess.move(m.trim());
          }
        } else {
          continue;
        }

        const history = gameChess.history({ verbose: true });
        const walker = new Chess();
        // A game is counted at most once per position, matching the
        // first-occurrence semantics of the original ply-by-ply walk.
        const visited = new Set<string>([startKey]);

        root.games.push(game);
        if (history.length > 0) {
          this.recordMove(root.moves, history[0], game);
        }

        for (let ply = 0; ply < history.length; ply++) {
          walker.move(history[ply].san);
          const key = this.normalizeFen(walker.fen());
          if (visited.has(key)) continue;
          visited.add(key);

          let node = index.get(key);
          if (!node) {
            node = { games: [], moves: new Map() };
            index.set(key, node);
          }
          node.games.push(game);
          if (ply + 1 < history.length) {
            this.recordMove(node.moves, history[ply + 1], game);
          }
        }
      } catch {
        /* skip corrupted games */
      }
    }

    this.index = index;
    return index;
  }

  /**
   * Explores the tree from the start position along moveHistory,
   * returning the current position's statistics and all next candidate moves.
   */
  public getPositionData(moveHistorySan: string[]): {
    fen: string;
    totalGames: number;
    candidateMoves: TreeNodeMove[];
    recentGames: RawGame[];
  } {
    // Replay moveHistory on a fresh chess instance to get current FEN
    const chess = new Chess();
    for (const move of moveHistorySan) {
      try {
        chess.move(move);
      } catch {
        break;
      }
    }

    const targetFen = this.normalizeFen(chess.fen());
    const isWhiteTurn = chess.turn() === "w";

    const index = this.buildIndex();
    const node = index.get(targetFen);
    const matchingGames = node?.games ?? [];
    const moveStatsMap = node?.moves ?? new Map<string, MoveStat>();

    const totalGames = matchingGames.length;

    // Convert map to array and compute percentages
    const candidateMoves: TreeNodeMove[] = Array.from(moveStatsMap.values()).map(
      (entry) => {
        const count = entry.games.length;
        const freq = totalGames > 0 ? Math.round((count / totalGames) * 100) : 0;
        const wPct = Math.round((entry.whiteWins / count) * 100);
        const bPct = Math.round((entry.blackWins / count) * 100);
        const dPct = 100 - wPct - bPct;

        // If analyzing target player, compute player's win rate in this move
        let playerWinPct = isWhiteTurn ? wPct : bPct;

        return {
          san: entry.san,
          from: entry.from,
          to: entry.to,
          gamesCount: count,
          frequencyPct: freq,
          whiteWins: entry.whiteWins,
          blackWins: entry.blackWins,
          draws: entry.draws,
          whiteWinPct: wPct,
          blackWinPct: bPct,
          drawPct: Math.max(0, dPct),
          playerWinPct,
          games: entry.games.slice(0, 10).map((g) => ({
            id: g.id,
            source: g.source,
            white: g.white,
            black: g.black,
            whiteRating: g.whiteRating,
            blackRating: g.blackRating,
            result: g.result,
            date: g.date,
          })),
        };
      }
    );

    // Sort by most played
    candidateMoves.sort((a, b) => b.gamesCount - a.gamesCount);

    return {
      fen: chess.fen(),
      totalGames,
      candidateMoves,
      recentGames: matchingGames.slice(0, 15),
    };
  }

  private recordMove(
    map: Map<string, MoveStat>,
    move: { san: string; from: string; to: string },
    game: RawGame
  ) {
    let item = map.get(move.san);
    if (!item) {
      item = {
        san: move.san,
        from: move.from,
        to: move.to,
        games: [],
        whiteWins: 0,
        blackWins: 0,
        draws: 0,
      };
      map.set(move.san, item);
    }

    item.games.push(game);
    if (game.result === "1-0") item.whiteWins++;
    else if (game.result === "0-1") item.blackWins++;
    else item.draws++;
  }
}
