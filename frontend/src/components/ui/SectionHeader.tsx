import React from "react";
import { Link } from "react-router-dom";
import { cn } from "./StatTile";

export function SectionHeader({ 
  title, 
  actionLabel, 
  actionTo, 
  className 
}: { 
  title: string | React.ReactNode; 
  actionLabel?: string; 
  actionTo?: string; 
  className?: string; 
}) {
  return (
    <div className={cn("section-header", className)}>
      <h2 className="section-title">{title}</h2>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="text-small text-muted flex-row gap-2" style={{ fontWeight: 500 }}>
          {actionLabel} 
          <span style={{ fontSize: "1.1em" }}>→</span>
        </Link>
      )}
    </div>
  );
}
