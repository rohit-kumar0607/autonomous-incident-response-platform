import { AlertTriangle, RefreshCw } from "lucide-react";

export function ErrorPanel({ title, description, onRetry }: { title: string; description?: string; onRetry: () => void }) {
  return (
    <div className="error-panel" role="alert">
      <AlertTriangle size={20} />
      <div>
        <div style={{ fontWeight: 600 }}>{title}</div>
        {description && <div className="text-muted text-small" style={{ marginTop: 4 }}>{description}</div>}
      </div>
      <button className="button-secondary" onClick={onRetry}><RefreshCw size={14} /> Retry</button>
    </div>
  );
}
