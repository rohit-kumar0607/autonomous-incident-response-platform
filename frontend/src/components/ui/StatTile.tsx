import React from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

export function StatTile({ 
  label, 
  value, 
  icon,
  iconBg,
  iconColor,
  trend, 
  className 
}: { 
  label: string; 
  value: string | number; 
  icon?: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  trend?: { value: string; positive?: boolean };
  className?: string;
}) {
  return (
    <div className={cn("surface", className)} style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <div className="flex-row gap-3 text-muted" style={{ fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase" }}>
        {icon && (
          <div style={{ width: 24, height: 24, borderRadius: 4, background: iconBg || "var(--bg-2)", color: iconColor || "var(--text-1)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            {icon}
          </div>
        )}
        {label}
      </div>
      <div style={{ fontSize: "1.75rem", fontWeight: 600, lineHeight: 1.1, color: "var(--text-0)" }}>
        {value}
      </div>
      {trend && (
        <div style={{ fontSize: "0.75rem", color: trend.positive ? "var(--success)" : "var(--critical)", fontWeight: 500 }}>
          {trend.positive ? "↘" : "↗"} {trend.value}
        </div>
      )}
    </div>
  );
}
