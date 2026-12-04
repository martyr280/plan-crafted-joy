import { createFileRoute } from "@tanstack/react-router";
import { TerritoryMapView } from "@/components/territory-map/TerritoryMapView";

// DEV ONLY: renders the page without sign-in against local fixture files, for screenshots.
// In production builds `import.meta.env.DEV` is false, so the view is never rendered here.
export const Route = createFileRoute("/dev/territory-map")({
  component: DevTerritoryMap,
});

function DevTerritoryMap() {
  if (import.meta.env.DEV && import.meta.env.VITE_TERRITORY_FIXTURE === "1") {
    return (
      <main className="p-4 sm:p-6 max-w-[1400px] mx-auto">
        <TerritoryMapView fixtureMode />
      </main>
    );
  }
  return (
    <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
      Page not found
    </div>
  );
}
