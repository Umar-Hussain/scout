"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { SearchBar } from "@/components/ui/SearchBar";
import { ScoutReportView } from "@/components/charts/ScoutReportView";
import type { ScoutReport } from "@/lib/scoutReport";
import type { RawGame } from "@/lib/fetchGames";
import {
  AlertCircle,
  Target,
  Sparkles,
  ShieldCheck,
  TreeDeciduous,
  BarChart3,
  Layers,
  ArrowRight
} from "lucide-react";

const OpeningTreeView = dynamic(
  () => import("@/components/scout/OpeningTreeView").then((m) => m.OpeningTreeView),
  { ssr: false }
);

function ScoutPageContent() {
  const searchParams = useSearchParams();
  const initialUser = searchParams.get("username") || "";
  const initialSource = (searchParams.get("source") || "lichess") as "lichess" | "chesscom";

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<(ScoutReport & { games?: RawGame[] }) | null>(null);
  const [viewMode, setViewMode] = useState<"tree" | "summary">("tree");

  async function handleSearch(username: string, source: "lichess" | "chesscom") {
    setLoading(true);
    setError(null);
    setReport(null);
    try {
      const res = await fetch(
        `/api/scout?username=${encodeURIComponent(username)}&source=${source}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to fetch repertoire");
      setReport(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialUser) {
      handleSearch(initialUser, initialSource);
    }
  }, [initialUser, initialSource]);

  return (
    <div className="p-4 lg:p-7 max-w-[1500px] mx-auto space-y-5">
      {/* Top Header & Search Controls */}
      <div className="bg-[#262421] rounded-2xl p-4 sm:p-5 border border-[#38352f] shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[#81b64c] flex items-center justify-center text-black font-black text-sm">
              🌳
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              OpeningTree Opponent Scouting
            </h1>
          </div>
          <p className="text-xs text-[#8b8987] mt-1">
            Consolidated opening repertoire explorer for Lichess and Chess.com games.
          </p>
        </div>

        {/* View Switcher: Interactive Tree vs Report Summary */}
        {report && (
          <div className="flex bg-[#21201d] p-1 rounded-xl border border-[#38352f] self-start md:self-auto">
            <button
              onClick={() => setViewMode("tree")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "tree"
                  ? "bg-[#81b64c] text-white shadow"
                  : "text-[#8b8987] hover:text-white"
              }`}
            >
              <TreeDeciduous size={14} />
              <span>Interactive OpeningTree</span>
            </button>
            <button
              onClick={() => setViewMode("summary")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === "summary"
                  ? "bg-[#363431] text-white shadow"
                  : "text-[#8b8987] hover:text-white"
              }`}
            >
              <BarChart3 size={14} />
              <span>Scout Summary & Leaks</span>
            </button>
          </div>
        )}
      </div>

      {/* Search Bar */}
      <div className="bg-[#262421] p-3.5 rounded-xl border border-[#38352f] shadow-md">
        <SearchBar
          onSearch={handleSearch}
          loading={loading}
          placeholder="Enter username to build tree (e.g. MagnusCarlsen, Hikaru)..."
        />
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-28 gap-3 bg-[#262421] rounded-2xl border border-[#38352f]">
          <div className="w-12 h-12 rounded-full border-4 border-[#38352f] border-t-[#81b64c] animate-spin" />
          <p className="text-sm font-bold text-white">Building Opening Tree...</p>
          <p className="text-xs text-[#8b8987]">
            Fetching games and constructing move transpositions & win rates
          </p>
        </div>
      )}

      {error && (
        <div className="p-4 bg-[#fa412d]/10 border border-[#fa412d]/30 rounded-xl flex items-start gap-3">
          <AlertCircle size={18} className="text-[#fa412d] shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-sm text-[#fa412d]">OpeningTree Error</div>
            <div className="text-xs text-[#c3c1be] mt-0.5">{error}</div>
          </div>
        </div>
      )}

      {/* Main View Area */}
      {report && (
        <div>
          {viewMode === "tree" ? (
            <OpeningTreeView
              games={report.games || []}
              targetUser={report.username}
              source={report.source}
            />
          ) : (
            <ScoutReportView report={report} />
          )}
        </div>
      )}
    </div>
  );
}

export default function ScoutPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-xs text-[#8b8987]">
          Loading OpeningTree...
        </div>
      }
    >
      <ScoutPageContent />
    </Suspense>
  );
}
