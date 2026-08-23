import React from "react";
import { cn } from "./StatTile";

export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div 
      className={cn(className)} 
      style={{ 
        background: "var(--bg-2)", 
        borderRadius: "var(--radius-sm)", 
        animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        ...style 
      }} 
    />
  );
}

export function TableSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <table className="data-table">
      <thead>
        <tr>
          <th><Skeleton style={{ height: 16, width: "40%" }} /></th>
          <th><Skeleton style={{ height: 16, width: "60%" }} /></th>
          <th><Skeleton style={{ height: 16, width: "50%" }} /></th>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }).map((_, i) => (
          <tr key={i}>
            <td><Skeleton style={{ height: 20, width: "80%" }} /></td>
            <td><Skeleton style={{ height: 20, width: "100%" }} /></td>
            <td><Skeleton style={{ height: 20, width: "60%" }} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
