import { EditorialPageHeader } from "@/components/EditorialPageHeader";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/DashboardContext";

export function HomeView() {
  const { setCurrentView, startNewTailorSession } = useDashboard();

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-5 py-10 md:px-10 md:py-16">
      <div className="space-y-8">
        <EditorialPageHeader
          title="Welcome"
          description="Resume Tailor has two main workflows. Use Persona to define how you want to present yourself across applications. Use Instructions to customize the assistant's system prompt. Use Tailor when you have a specific job in mind and want to shape your resume around that role."
        />
        <div className="flex max-w-md flex-col gap-3 border-t border-border/40 pt-8">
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
            onClick={() => setCurrentView("instructions")}
          >
            Update instructions
          </Button>
          <Button
            className="w-full"
            type="button"
            variant="secondary"
            onClick={startNewTailorSession}
          >
            Create resume for a job
          </Button>
        </div>
      </div>
    </div>
  );
}
