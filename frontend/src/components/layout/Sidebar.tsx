import { NavLink } from "react-router-dom";
import { 
  LayoutDashboard, 
  AlertCircle, 
  Box, 
  Activity, 
  Bell, 
  BarChart2, 
  Settings,
  User
} from "lucide-react";

export function Sidebar() {
  return (
    <aside className="sidebar" style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <div className="brand-header" style={{ borderBottom: "none", padding: "var(--space-5)", display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <div style={{ background: "var(--text-0)", color: "var(--bg-0)", padding: "2px 4px", borderRadius: "2px", fontWeight: 800, fontSize: "0.9rem" }}>SRE</div>
        <span style={{ fontSize: "0.75rem", lineHeight: 1.1, fontWeight: 500, color: "var(--text-1)", textTransform: "uppercase", letterSpacing: "0.05em" }}>Command<br/>Center</span>
      </div>
      
      <nav className="nav-links" style={{ flex: 1, padding: "0 var(--space-3)" }}>
        <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><LayoutDashboard size={16} /> Overview</NavLink>
        <NavLink to="/incidents" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><AlertCircle size={16} /> Incidents</NavLink>
        <NavLink to="/services" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><Box size={16} /> Services</NavLink>
        <NavLink to="/observability" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><Activity size={16} /> Observability</NavLink>
        
        <div style={{ margin: "var(--space-4) 0", height: "1px", background: "var(--border)", opacity: 0.5 }} />
        
        <NavLink to="/alerts" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><Bell size={16} /> Alerts</NavLink>
        <NavLink to="/reports" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><BarChart2 size={16} /> Reports</NavLink>
        <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}><Settings size={16} /> Settings</NavLink>
      </nav>

      <div style={{ padding: "var(--space-4)", borderTop: "1px solid var(--border)", display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--bg-2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <User size={16} className="text-muted" />
        </div>
        <div>
          <div style={{ fontSize: "0.8rem", fontWeight: 600 }}>sre-operator</div>
          <div style={{ fontSize: "0.7rem", color: "var(--text-2)" }}>Administrator</div>
        </div>
      </div>
    </aside>
  );
}
