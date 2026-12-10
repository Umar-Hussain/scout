/**
 * Chess platform API helpers — Lichess & Chess.com.
 *
 * Lichess API reference: https://lichess.org/api
 *  - GET /api/games/user/{username}   → NDJSON game stream
 *  - GET /api/user/{username}         → user profile JSON
 *  - GET /api/game/export/{gameId}    → single game PGN or JSON
 *
 * Chess.com API reference: https://www.chess.com/news/view/published-data-api
 *  - GET /pub/player/{user}/games/{year}/{month}
 */

export type GameSource = "lichess" | "chesscom";

export interface RawGame {
  id: string;
  source: GameSource;
  /** Full PGN string (may be empty for some Chess.com games) */
  pgn: string;
  /** Space-separated SAN moves, available from Lichess without PGN overhead */
  moves?: string;
  white: string;
  black: string;
  whiteRating?: number;
  blackRating?: number;
  result: "1-0" | "0-1" | "1/2-1/2";
  /** Termination: resign | mate | draw | stalemate | outoftime | cheat | noStart */
  termination?: string;
  /** Lichess speed: ultraBullet | bullet | blitz | rapid | classical | correspondence */
  speed?: string;
  /** Raw time control string e.g. "180+0", "300+3" */
  timeControl?: string;
  date?: string;
  /** Opening info as provided by Lichess (ECO, name, ply) */
  opening?: { eco: string; name: string; ply: number };
  /** Variant: standard | chess960 | crazyhouse | etc. */
  variant?: string;
  /** Source of the game (arena, lobby, etc.) */
  gameSource?: string;
}

export interface LichessUserProfile {
  id: string;
  username: string;
  title?: string;
  patron?: boolean;
  perfs: Record<
    string,
    { games: number; rating: number; rd: number; prog: number; prov?: boolean }
  >;
  count: {
    all: number;
    rated: number;
    win: number;
    loss: number;
    draw: number;
  };
  playTime?: { total: number; tv: number };
  createdAt?: number;
  seenAt?: number;
  url?: string;
}

// ─── Rate-limit aware fetch ────────────────────────────────────────────────────

const LICHESS_BASE = "https://lichess.org";
const CHESSCOM_BASE = "https://api.chess.com/pub";

async function apiFetch(url: string, headers?: Record<string, string>): Promise<Response> {
  const reqHeaders: Record<string, string> = {
    "User-Agent": "ScoutChess/1.0 (https://github.com/Umar-Hussain/scout)",
    ...headers,
  };

  // Inject Lichess Bearer token if querying Lichess and token is configured
  if (url.startsWith(LICHESS_BASE) && !reqHeaders["Authorization"]) {
    const lichessToken = process.env.LICHESS_API_TOKEN?.trim();
    if (lichessToken) {
      reqHeaders["Authorization"] = `Bearer ${lichessToken}`;
    }
  }

  // 50-second timeout so Vercel's 60s function limit is never hit mid-stream
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 50_000);

  let res: Response;
  try {
    res = await fetch(url, {
      headers: reqHeaders,
      signal: controller.signal,
      next: { revalidate: 300 }, // Cache 5 minutes in Next.js
    });
  } catch (err) {
    if ((err as { name?: string }).name === "AbortError") {
      throw new Error("Request timed out. Try fetching fewer games.");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  // Respect rate limit headers
  if (res.status === 429) {
    const retryAfter = res.headers.get("retry-after") ?? "60";
    throw new Error(
      `Rate limited by API. Please wait ${retryAfter}s before retrying.`
    );
  }

  return res;
}

// ─── Lichess: User Profile ─────────────────────────────────────────────────────

export async function fetchLichessProfile(
  username: string
): Promise<LichessUserProfile> {
  const res = await apiFetch(
    `${LICHESS_BASE}/api/user/${encodeURIComponent(username)}`
  );
  if (res.status === 404) throw new Error(`User "${username}" not found on Lichess.`);
  if (!res.ok) throw new Error(`Lichess API error ${res.status} for user profile.`);
  return res.json();
}

// ─── Lichess: Games Stream (NDJSON) ───────────────────────────────────────────

export async function fetchLichessGames(
  username: string,
  opts: {
    max?: number;
    /** Only fetch rated games */
    rated?: boolean;
    /** Filter by perf type: bullet | blitz | rapid | classical | correspondence */
    perfType?: string;
    /** Only standard variant games (skip 960, crazyhouse etc.) */
    standardOnly?: boolean;
  } = {}
): Promise<RawGame[]> {
  const { max = 100, rated, perfType, standardOnly = true } = opts;

  const params = new URLSearchParams({
    max: String(max),
    // Request opening data — gives us ECO code, name, ply for free
    opening: "true",
    // Get PGN embedded in JSON (slower but gives full PGN)
    pgnInJson: "true",
    // Skip clock times to reduce payload size
    clocks: "false",
    // Skip inline evaluations (we do our own Stockfish)
    evals: "false",
    // Skip tags we don't need in the PGN header
    tags: "true",
    // Moves as SAN string (always included)
    moves: "true",
  });

  if (rated !== undefined) params.set("rated", String(rated));
  if (perfType) params.set("perfType", perfType);

  const url = `${LICHESS_BASE}/api/games/user/${encodeURIComponent(username)}?${params}`;

  const res = await apiFetch(url, {
    Accept: "application/x-ndjson",
  });

  if (res.status === 404) throw new Error(`User "${username}" not found on Lichess.`);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const msg = body.slice(0, 200).replace(/\n/g, " ").trim();
    throw new Error(`Lichess games API error ${res.status}${msg ? `: ${msg}` : ""}`);
  }

  const contentType = res.headers.get("content-type") ?? "";
  const text = await res.text();

  // Guard: if the response isn't NDJSON (e.g. a plain-text error page), surface it
  if (!contentType.includes("ndjson") && !text.trim().startsWith("{")) {
    throw new Error(`Lichess returned unexpected response: ${text.slice(0, 200)}`);
  }

  const games: RawGame[] = [];

  for (const line of text.trim().split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    try {
      const g = parseLichessGame(trimmed);
      // Optionally filter to standard only
      if (standardOnly && g.variant && g.variant !== "standard") continue;
      games.push(g);
    } catch {
      /* skip malformed lines */
    }
  }

  return games;
}

/**
 * Parse a single Lichess NDJSON game line into our RawGame format.
 *
 * Lichess game object shape (relevant fields):
 * {
 *   id: string,
 *   rated: boolean,
 *   variant: "standard" | "chess960" | ...,
 *   speed: "bullet" | "blitz" | "rapid" | "classical" | ...,
 *   perf: string,
 *   createdAt: number (unix ms),
 *   status: "mate" | "resign" | "draw" | "stalemate" | "outoftime" | ...,
 *   source: "lobby" | "arena" | "pool" | ...,
 *   players: {
 *     white: { user: { name, title, id }, rating, ratingDiff },
 *     black: { user: { name, title, id }, rating, ratingDiff }
 *   },
 *   winner?: "white" | "black",   // absent for draws
 *   opening?: { eco: string, name: string, ply: number },
 *   moves: string,                // space-separated SAN e.g. "e4 e5 Nf3 ..."
 *   pgn: string,                  // full PGN (when pgnInJson=true)
 *   clock: { initial: number, increment: number, totalTime: number }  // seconds
 * }
 */
function parseLichessGame(line: string): RawGame {
  const g = JSON.parse(line);

  // Determine result
  let result: RawGame["result"];
  if (g.winner === "white") result = "1-0";
  else if (g.winner === "black") result = "0-1";
  else result = "1/2-1/2";

  // Time control — clock.initial and clock.increment are in SECONDS
  let timeControl: string | undefined;
  if (g.clock) {
    const inc = g.clock.increment ?? 0;
    timeControl = `${g.clock.initial}+${inc}`; // e.g. "180+0", "300+3"
  }

  return {
    id: g.id,
    source: "lichess",
    pgn: g.pgn ?? "",
    moves: g.moves ?? "",
    white: g.players?.white?.user?.name ?? "",
    black: g.players?.black?.user?.name ?? "",
    whiteRating: g.players?.white?.rating,
    blackRating: g.players?.black?.rating,
    result,
    termination: g.status,
    speed: g.speed,
    timeControl,
    date: g.createdAt
      ? new Date(g.createdAt).toISOString().slice(0, 10)
      : undefined,
    opening: g.opening
      ? {
          eco: g.opening.eco,
          name: g.opening.name,
          ply: g.opening.ply,
        }
      : undefined,
    variant: g.variant ?? "standard",
    gameSource: g.source,
  };
}

// ─── Lichess: Single Game Export ──────────────────────────────────────────────

/**
 * Fetch a single Lichess game by ID.
 * Used by the Game Review page when a Lichess URL is pasted.
 */
export async function fetchLichessGameById(gameId: string): Promise<string> {
  const res = await apiFetch(
    `${LICHESS_BASE}/game/export/${encodeURIComponent(gameId)}?clocks=false&evals=false`,
    { Accept: "application/x-chess-pgn" }
  );
  if (res.status === 404) throw new Error(`Game "${gameId}" not found on Lichess.`);
  if (!res.ok) throw new Error(`Lichess export error: ${res.status}`);
  return res.text();
}

// ─── Chess.com ─────────────────────────────────────────────────────────────────

/**
 * Chess.com API: /pub/player/{username}/games/{year}/{month}
 *
 * Game object shape:
 * {
 *   url: string,
 *   pgn: string,                   // full PGN with headers + moves
 *   time_control: string,          // e.g. "300", "600+5", "900+10"
 *   end_time: number,              // unix timestamp (seconds)
 *   rated: boolean,
 *   time_class: "bullet"|"blitz"|"rapid"|"daily",
 *   rules: "chess"|"chess960"|...,
 *   white: { username, rating, result: "win"|"lose"|"agreed"|... },
 *   black: { username, rating, result: "win"|"lose"|"agreed"|... }
 * }
 */
export async function fetchChesscomGames(
  username: string,
  months = 3
): Promise<RawGame[]> {
  const games: RawGame[] = [];
  const now = new Date();

  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const url = `${CHESSCOM_BASE}/player/${encodeURIComponent(username)}/games/${year}/${month}`;

    try {
      const res = await apiFetch(url);
      if (res.status === 404) continue; // no games that month
      if (!res.ok) continue;

      const data = await res.json();
      for (const g of data.games ?? []) {
        // Skip non-standard rules
        if (g.rules && g.rules !== "chess") continue;

        const gameId = g.url?.split("/").pop() ?? String(Math.random());

        // Determine result
        let result: RawGame["result"];
        if (g.white?.result === "win") result = "1-0";
        else if (g.black?.result === "win") result = "0-1";
        else result = "1/2-1/2";

        // Parse termination from PGN headers
        const terminationMatch = g.pgn?.match(/\[Termination "([^"]+)"\]/);
        const termination = terminationMatch?.[1];

        // Extract opening from PGN headers if present
        const ecoMatch = g.pgn?.match(/\[ECO "([^"]+)"\]/);
        const openingMatch = g.pgn?.match(/\[Opening "([^"]+)"\]/);

        games.push({
          id: gameId,
          source: "chesscom",
          pgn: g.pgn ?? "",
          white: g.white?.username ?? "",
          black: g.black?.username ?? "",
          whiteRating: g.white?.rating,
          blackRating: g.black?.rating,
          result,
          termination,
          speed: g.time_class,
          timeControl: g.time_control,
          date: g.end_time
            ? new Date(g.end_time * 1000).toISOString().slice(0, 10)
            : undefined,
          opening: ecoMatch
            ? {
                eco: ecoMatch[1],
                name: openingMatch?.[1] ?? ecoMatch[1],
                ply: 0, // not available from Chess.com
              }
            : undefined,
          variant: g.rules === "chess960" ? "chess960" : "standard",
        });
      }
    } catch {
      /* skip failed month — don't break the entire request */
    }
  }

  return games;
}

// ─── Unified entry point ───────────────────────────────────────────────────────

export async function fetchGames(
  username: string,
  source: GameSource,
  opts: { max?: number; months?: number } = {}
): Promise<RawGame[]> {
  if (source === "lichess") {
    return fetchLichessGames(username, {
      max: opts.max ?? 500,
      standardOnly: true,
    });
  }
  return fetchChesscomGames(username, opts.months ?? 24);
}
