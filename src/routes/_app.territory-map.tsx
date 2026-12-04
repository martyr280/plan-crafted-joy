import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { TerritoryMapView } from "@/components/territory-map/TerritoryMapView";

export const Route = createFileRoute("/_app/territory-map")({
  component: TerritoryMapPage,
  head: () => ({
    meta: [
      { title: "Territory Map · Nelson AI" },
      { name: "description", content: "Sales territories and account sales change on a map." },
    ],
  }),
});

function TerritoryMapPage() {
  const { hasRole } = useAuth();
  // Gate before mounting the view so no territory/sales request is made for other roles (RLS also enforces this).
  if (!hasRole("admin") && !hasRole("sales_manager")) {
    return (
      <div className="max-w-md space-y-2">
        <h1 className="text-lg font-semibold">Not available</h1>
        <p className="text-sm text-muted-foreground">
          The Territory Map is available to admins and sales managers.
        </p>
      </div>
    );
  }
  return <TerritoryMapView />;
}
