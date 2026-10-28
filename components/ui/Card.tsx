"use client";

import { ReactNode } from "react";

interface Props {
  title: string;
  subtitle?: string;
  badge?: string;
  badgeColor?: string;
  children: ReactNode;
  className?: string;
}

export function Card({
  title,
  subtitle,
  badge,
  badgeColor,
  children,
  className = "",
}: Props) {
  const accent = badgeColor ?? "#81b64c";
  return (
    <div
      className={`rounded-xl p-5 bg-[#262421] border border-[#38352f] shadow-md ${className}`}
    >
      <div className="flex items-start justify-between mb-4 gap-2">
        <div>
          <h3 className="text-sm font-bold text-white">{title}</h3>
          {subtitle && (
            <p className="text-xs text-[#8b8987] mt-0.5">{subtitle}</p>
          )}
        </div>
        {badge && (
          <span
            className="text-xs font-semibold px-2 py-0.5 rounded-full shrink-0"
            style={{
              background: `${accent}20`,
              color: accent,
            }}
          >
            {badge}
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl p-4 flex flex-col gap-1 bg-[#262421] border border-[#38352f] shadow-md">
      <span className="text-xs text-[#8b8987]">{label}</span>
      <span
        className="text-2xl font-black"
        style={{ color: color ?? "#81b64c" }}
      >
        {value}
      </span>
      {sub && <span className="text-xs text-[#8b8987]">{sub}</span>}
    </div>
  );
}
