import { RouterProvider, createBrowserRouter } from "react-router-dom";
import { Shell } from "./components/layout/Shell";
import { OverviewPage } from "./pages/OverviewPage";
import { IncidentsPage } from "./pages/IncidentsPage";
import { IncidentDetailPage } from "./pages/IncidentDetailPage";
import { EmptyState } from "./components/ui/EmptyState";

const router = createBrowserRouter([
  {
    path: "/",
    element: <Shell />,
    children: [
      {
        index: true,
        element: <OverviewPage />,
      },
      {
        path: "incidents",
        element: <IncidentsPage />,
      },
      {
        path: "incidents/:id",
        element: <IncidentDetailPage />,
      },
      {
        path: "services",
        element: <EmptyState title="Services" description="Services list coming soon." />,
      },
      {
        path: "observability",
        element: <EmptyState title="Observability" description="Metrics dashboard coming soon." />,
      },
    ],
  },
]);

function App() {
  return <RouterProvider router={router} />;
}

export default App;
