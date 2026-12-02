"use client";

import { useState, useEffect } from "react";
import { SearchBar } from "@/components/ui/SearchBar";
import { InsightsView } from "@/components/charts/InsightsView";
import type { InsightReport } from "@/lib/insights";
import { AlertCircle, Brain, Sparkles, TrendingUp } from "lucide-react";

export default function InsightsPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<InsightReport | null>(null);

  async function handleSearch(username: string, source: "lichess" | "chesscom") {
    setLoading(true);
    setError(null);
    setReport(null);
    try {
      const res = await fetch(
        `/api/games?username=${encodeURIComponent(username)}&source=${source}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to fetch");
      setReport(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  // Auto-load removed — user enters username via SearchBar

  return (
    <div className="p-4 lg:p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-[#262421] rounded-2xl p-6 border border-[#38352f] shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#5c8bb0]/20 text-[#5c8bb0] text-xs font-bold mb-2">
            <Brain size={13} />
            <span>Behavioral Chess Analytics</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Player Performance & Blunder Tendencies
          </h1>
          <p className="text-xs sm:text-sm text-[#8b8987] mt-1">
            Detect whether you crack in the opening, middlegame, or endgame, and identify time pressure breakdowns.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-[#262421] p-4 rounded-xl border border-[#38352f] shadow-md">
        <SearchBar
          onSearch={handleSearch}
          loading={loading}
          placeholder="Enter player username..."
        />
      </div>

      {loading && (
        <div className="flex flex-col items-center justify-center py-24 gap-3 bg-[#262421] rounded-xl border border-[#38352f]">
          <div className="w-12 h-12 rounded-full border-4 border-[#38352f] border-t-[#81b64c] animate-spin" />
          <p className="text-sm font-bold text-white">Aggregating Match Patterns...</p>
        </div>
      )}

      {error && (
        <div className="p-4 bg-[#fa412d]/10 border border-[#fa412d]/30 rounded-xl flex items-center gap-2 text-xs text-[#fa412d]">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {!loading && !error && !report && (
        <div className="bg-[#262421] rounded-2xl border border-[#38352f] p-10 text-center space-y-6">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#5c8bb0]/15 text-[#5c8bb0] mb-2">
            <TrendingUp size={32} />
          </div>
          <div>
            <h3 className="text-xl font-black text-white mb-2">What phase do you collapse in?</h3>
            <p className="text-sm text-[#8b8987] max-w-md mx-auto leading-relaxed">
              Enter a username above to see move-accuracy breakdown by game phase, time-pressure patterns, and opening vs endgame tendencies.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-xl mx-auto text-left">
            {[
              { emoji: "⚔️", label: "Opening Phase", desc: "Theory depth and first-move accuracy" },
              { emoji: "♟️", label: "Middlegame", desc: "Tactical patterns and blunder clusters" },
              { emoji: "👑", label: "Endgame", desc: "Conversion rate under time pressure" },
            ].map((item) => (
              <div key={item.label} className="p-3 rounded-xl bg-[#21201d] border border-[#38352f]">
                <div className="text-xl mb-1">{item.emoji}</div>
                <div className="text-xs font-bold text-white">{item.label}</div>
                <div className="text-[11px] text-[#8b8987] mt-0.5">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {report && (
        <div className="space-y-6">
          <div className="p-4 bg-[#262421] rounded-xl border border-[#38352f] flex items-center justify-between shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#5c8bb0] flex items-center justify-center text-white font-black text-xl shadow">
                {report.username[0]?.toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-black text-white">{report.username}</h2>
                <p className="text-xs text-[#8b8987]">
                  {report.totalGames} games analyzed · Collapse phase: <b className="text-white capitalize">{report.collapsePhase}</b>
                </p>
              </div>
            </div>
          </div>

          <InsightsView report={report} />
        </div>
      )}
    </div>
  );
}
