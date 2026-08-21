import {
  Activity,
  AlertTriangle,
  Bot,
  Database,
  GitBranch,
  RadioTower,
  ShieldCheck,
  Siren,
  TerminalSquare,
} from "lucide-react";

import { StatusBadge } from "./components/ui/StatusBadge";
import { SeverityPill } from "./components/ui/SeverityPill";

const serviceFlow = [
  "Order Service",
  "User Service",
  "Inventory Service",
  "Payment Service",
];

const pipelineStages = [
  { label: "Detect", icon: Siren },
  { label: "Collect", icon: RadioTower },
  { label: "Analyze", icon: Bot },
  { label: "Resolve", icon: ShieldCheck },
];

function App() {
  return (
    <main className="app-shell">
      <aside className="command-rail" aria-label="Command navigation">
        <div className="brand-lockup">
          <div className="brand-mark">AI</div>
          <div>
            <p className="eyebrow">Autonomous</p>
            <h1>Incident Response</h1>
          </div>
        </div>

        <nav className="rail-nav" aria-label="Primary">
          <a className="rail-link rail-link-active" href="/">
            <Activity size={18} />
            Overview
          </a>
          <a className="rail-link" href="/">
            <AlertTriangle size={18} />
            Incidents
          </a>
          <a className="rail-link" href="/">
            <GitBranch size={18} />
            Services
          </a>
          <a className="rail-link" href="/">
            <TerminalSquare size={18} />
            Observability
          </a>
        </nav>

        <div className="rail-footer">
          <span className="connection-dot" />
          <span>Control plane</span>
        </div>
      </aside>

      <section className="workspace">
        <header className="workspace-header">
          <div>
            <p className="eyebrow">SRE Command Center</p>
            <h2>Autonomous Incident Response Platform</h2>
          </div>
        </header>

        <section className="hero-grid" aria-label="System overview foundation">
          <div className="hero-panel hero-panel-primary">
            <div className="panel-heading">
              <span className="panel-icon">
                <RadioTower size={18} />
              </span>
              <div>
                <p className="eyebrow">Signal Pipeline</p>
                <h3>Telemetry to resolution</h3>
              </div>
            </div>

            <div className="pipeline">
              {pipelineStages.map((stage) => {
                const Icon = stage.icon;
                return (
                  <div className="pipeline-stage" key={stage.label}>
                    <div className="pipeline-icon">
                      <Icon size={18} />
                    </div>
                    <span>{stage.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="hero-panel">
            <div className="panel-heading">
              <span className="panel-icon panel-icon-warn">
                <AlertTriangle size={18} />
              </span>
              <div>
                <p className="eyebrow">Incident Surfaces</p>
                <h3>Severity and status language</h3>
              </div>
            </div>
            <div className="badge-stack">
              <SeverityPill severity="SEV-1" />
              <SeverityPill severity="SEV-2" />
              <SeverityPill severity="SEV-3" />
              <StatusBadge status="INVESTIGATING" />
              <StatusBadge status="RESOLVED" />
            </div>
          </div>
        </section>

        <section className="content-grid">
          <div className="surface">
            <div className="section-title">
              <div>
                <p className="eyebrow">Dependency Path</p>
                <h3>Checkout service chain</h3>
              </div>
              <Database size={18} />
            </div>
            <div className="service-chain">
              {serviceFlow.map((service, index) => (
                <div className="service-node" key={service}>
                  <span className="service-index">0{index + 1}</span>
                  <span>{service}</span>
                  <span className="service-health">observed</span>
                </div>
              ))}
            </div>
          </div>

          <div className="surface surface-muted">
            <div className="section-title">
              <div>
                <p className="eyebrow">Design System</p>
                <h3>Dark-first observability foundation</h3>
              </div>
              <ShieldCheck size={18} />
            </div>
            <div className="token-preview">
              <span className="token-swatch swatch-critical" />
              <span className="token-swatch swatch-warning" />
              <span className="token-swatch swatch-success" />
              <span className="token-swatch swatch-info" />
            </div>
            <p className="muted-copy">
              Severity, status, telemetry, logs, and RCA surfaces share one
              visual language across the investigation workflow.
            </p>
          </div>
        </section>
      </section>
    </main>
  );
}

export default App;
