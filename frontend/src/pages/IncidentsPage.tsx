import { useEffect, useState } from "react";
import { getIncidents } from "../api/incidents";
import type { IncidentSummary } from "../types/incident";
import { SectionHeader } from "../components/ui/SectionHeader";
import { ActiveIncidentsTable } from "../components/overview/ActiveIncidentsTable";
import { TableSkeleton } from "../components/ui/Skeleton";

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<IncidentSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchIncidents = async () => {
      try {
        const data = await getIncidents();
        setIncidents(data);
      } catch (error) {
        console.error("Failed to load incidents", error);
      } finally {
        setLoading(false);
      }
    };
    fetchIncidents();
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
      <div className="surface" style={{ padding: 0 }}>
        <SectionHeader title="All Incidents" />
        <div style={{ padding: "var(--space-4)" }}>
          {loading ? (
            <TableSkeleton />
          ) : (
            <ActiveIncidentsTable incidents={incidents} />
          )}
        </div>
      </div>
    </div>
  );
}
