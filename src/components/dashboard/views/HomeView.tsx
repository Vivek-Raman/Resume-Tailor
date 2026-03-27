import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/DashboardContext";

export function HomeView() {
  const { setCurrentView } = useDashboard();

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h1 className="text-lg font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Resume Tailor has two main workflows. Use Persona to define how you
          want to present yourself across applications. Use Tailor when you have
          a specific job in mind and want to shape your resume around that role.
        </p>
      </div>
      <div className="flex max-w-md flex-col gap-2">
        <Button
          className="w-full"
          type="button"
          onClick={() => setCurrentView("persona")}
        >
          Update persona
        </Button>
        <Button
          className="w-full"
          type="button"
          variant="secondary"
          onClick={() => setCurrentView("tailor")}
        >
          Create resume for a job
        </Button>
      </div>
    </div>
  );
}
