import { fetchGames } from "@/lib/fetchGames";
import { extractPuzzleCandidates } from "@/lib/puzzles";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const username = searchParams.get("username")?.trim();
  const source = (searchParams.get("source") ?? "lichess") as
    | "lichess"
    | "chesscom";

  if (!username) {
    return NextResponse.json({ error: "username required" }, { status: 400 });
  }

  try {
    const games = await fetchGames(username, source);
    const puzzles = extractPuzzleCandidates(games, username, 20);
    return NextResponse.json({ puzzles });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
