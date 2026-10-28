"use client";

import type { InsightReport } from "@/lib/insights";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, CartesianGrid
} from "recharts";
import { Flame, Clock, Award, AlertTriangle, ShieldCheck } from "lucide-react";

interface Props {
  report: InsightReport;
}

export function InsightsView({ report }: Props) {
  const phaseData = [
    { phase: "Opening (< 20 ply)", mistakes: report.phaseStats.opening },
    { phase: "Middlegame (20-50 ply)", mistakes: report.phaseStats.middlegame },
    { phase: "Endgame (> 50 ply)", mistakes: report.phaseStats.endgame },
  ];

  const tcData = report.resultsByTimeControl.map((r) => ({
    name: r.label,
    wins: r.wins,
    losses: r.losses,
    draws: r.draws,
  }));

  const monthData = report.gamesByMonth.map((m) => ({
    name: m.month,
    games: m.games,
    wins: m.wins,
  }));

  const tooltipStyle = {
    background: "#21201d",
    border: "1px solid #38352f",
    color: "#ffffff",
    borderRadius: "8px",
    fontSize: "12px",
  };

  return (
    <div className="space-y-6">
      {/* 4 Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Matches", value: report.totalGames, sub: "rated games", color: "#ffffff" },
          { label: "Avg Game Length", value: `${report.avgGameLength} moves`, sub: "full duration", color: "#5c8bb0" },
          { label: "Longest Win Streak", value: `${report.winStreakMax} wins`, sub: "peak form", color: "#81b64c" },
          { label: "Longest Loss Streak", value: `${report.lossStreakMax} losses`, sub: "tilt risk", color: "#fa412d" },
        ].map((card) => (
          <div
            key={card.label}
            className="p-4 bg-[#262421] rounded-xl border border-[#38352f] shadow-md"
          >
            <div className="text-xs text-[#8b8987] font-semibold">{card.label}</div>
            <div className="text-2xl font-black mt-1" style={{ color: card.color }}>
              {card.value}
            </div>
            <div className="text-[11px] text-[#8b8987] mt-0.5">{card.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Phase Breakdown */}
        <div className="p-5 bg-[#262421] rounded-2xl border border-[#38352f] shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm">Collapse Phase Analysis</h3>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#fa412d]/20 text-[#fa412d] capitalize">
              Weakest: {report.collapsePhase}
            </span>
          </div>
          <p className="text-xs text-[#8b8987]">
            Distribution of matches lost during each stage of the game.
          </p>
          <div className="h-56 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={phaseData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#312e2b" />
                <XAxis dataKey="phase" tick={{ fill: "#8b8987", fontSize: 10 }} />
                <YAxis tick={{ fill: "#8b8987", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="mistakes" fill="#fa412d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Time Control Distribution */}
        <div className="p-5 bg-[#262421] rounded-2xl border border-[#38352f] shadow-lg space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-sm">Results by Speed / Format</h3>
            <span className="text-[11px] text-[#8b8987]">Wins (Green) vs Losses (Red)</span>
          </div>
          <p className="text-xs text-[#8b8987]">
            Performance across Bullet, Blitz, Rapid, and Classical matches.
          </p>
          <div className="h-56 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tcData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#312e2b" />
                <XAxis dataKey="name" tick={{ fill: "#8b8987", fontSize: 11 }} />
                <YAxis tick={{ fill: "#8b8987", fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="wins" stackId="a" fill="#81b64c" />
                <Bar dataKey="draws" stackId="a" fill="#524e47" />
                <Bar dataKey="losses" stackId="a" fill="#fa412d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Mistake Pattern Ranking */}
      <div className="p-5 bg-[#262421] rounded-2xl border border-[#38352f] shadow-lg space-y-4">
        <h3 className="font-bold text-white text-sm">Recurring Leak Diagnosis</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {report.mistakePatterns.map((p, idx) => (
            <div
              key={idx}
              className="p-3.5 bg-[#21201d] rounded-xl border border-[#38352f] flex items-center gap-3"
            >
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center font-black text-lg shrink-0"
                style={{
                  backgroundColor: idx === 0 ? "rgba(250,65,45,0.2)" : "rgba(240,193,92,0.15)",
                  color: idx === 0 ? "#fa412d" : "#f0c15c",
                }}
              >
                {p.count}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-xs text-white truncate">{p.type}</div>
                <div className="text-[11px] text-[#8b8987] leading-tight mt-0.5">
                  {p.description}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
