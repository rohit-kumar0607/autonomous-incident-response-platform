import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";

export function Topbar() {
  const [time, setTime] = useState("");

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString(undefined, { hour12: true, hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="topbar" style={{ background: "var(--bg-0)", height: 48, padding: "0 var(--space-6)" }}>
      <div className="flex-row gap-3">
        <span className="text-muted" style={{ textTransform: "uppercase", letterSpacing: "1px", fontSize: "0.75rem", fontWeight: 500 }}>
          Autonomous Incident Response Platform
        </span>
      </div>
      <div className="flex-row gap-4">
        <div className="flex-row gap-2">
          <div className="severity-dot" style={{ color: "var(--success)" }} />
          <span className="text-small" style={{ color: "var(--text-1)" }}>All Systems Operational</span>
        </div>
        <span className="text-small text-muted" style={{ paddingLeft: "var(--space-4)" }}>
          {time}
        </span>
        <button style={{ background: "transparent", border: "none", color: "var(--text-2)", cursor: "pointer", display: "flex", alignItems: "center" }}>
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
