import React from "react";
import { cn } from "./StatTile";

export function EmptyState({ 
  title, 
  description, 
  icon,
  className
}: { 
  title: string; 
  description: string; 
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex-row", className)} style={{ flexDirection: "column", justifyContent: "center", padding: "var(--space-8)", textAlign: "center", gap: "var(--space-4)" }}>
      {icon && (
        <div style={{ color: "var(--text-2)", marginBottom: "var(--space-2)" }}>
          {icon}
        </div>
      )}
      <div>
        <div style={{ fontWeight: 600, color: "var(--text-0)", marginBottom: "var(--space-2)" }}>{title}</div>
        <div className="text-muted text-small" style={{ maxWidth: "300px" }}>{description}</div>
      </div>
    </div>
  );
}
