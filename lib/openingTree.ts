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

/**
 * Builds an in-memory Opening Tree from a list of raw games.
 * Maps position FEN (normalized piece+turn) or move sequence path to child move stats.
 */
export class OpeningTreeBuilder {
  private games: RawGame[];
  private targetPlayer: string;
  private colorFilter: "both" | "white" | "black";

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

    // Track matching games and child moves
    const matchingGames: RawGame[] = [];
    const moveStatsMap = new Map<
      string,
      {
        san: string;
        from: string;
        to: string;
        games: RawGame[];
        whiteWins: number;
        blackWins: number;
        draws: number;
      }
    >();

    for (const game of this.games) {
      const isWhite = game.white.toLowerCase() === this.targetPlayer;
      const isBlack = game.black.toLowerCase() === this.targetPlayer;

      // Color filter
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

        // Walk through the game and check if it reaches targetFen
        const walker = new Chess();
        let matched = false;

        // Check if root matches
        if (moveHistorySan.length === 0) {
          matched = true;
          matchingGames.push(game);

          if (history.length > 0) {
            const nextMove = history[0];
            this.recordMove(moveStatsMap, nextMove.san, nextMove.from, nextMove.to, game);
          }
          continue;
        }

        // Walk through game moves
        for (let ply = 0; ply < history.length; ply++) {
          const move = history[ply];
          walker.move(move.san);

          if (this.normalizeFen(walker.fen()) === targetFen) {
            matched = true;
            matchingGames.push(game);

            // If there's a subsequent move in this game, record it
            if (ply + 1 < history.length) {
              const nextMove = history[ply + 1];
              this.recordMove(
                moveStatsMap,
                nextMove.san,
                nextMove.from,
                nextMove.to,
                game
              );
            }
            break;
          }
        }
      } catch {
        /* skip corrupted games */
      }
    }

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
    map: Map<
      string,
      {
        san: string;
        from: string;
        to: string;
        games: RawGame[];
        whiteWins: number;
        blackWins: number;
        draws: number;
      }
    >,
    san: string,
    from: string,
    to: string,
    game: RawGame
  ) {
    if (!map.has(san)) {
      map.set(san, {
        san,
        from,
        to,
        games: [],
        whiteWins: 0,
        blackWins: 0,
        draws: 0,
      });
    }

    const item = map.get(san)!;
    item.games.push(game);
    if (game.result === "1-0") item.whiteWins++;
    else if (game.result === "0-1") item.blackWins++;
    else item.draws++;
  }
}
