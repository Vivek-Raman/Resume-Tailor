import { FileText, SlidersHorizontal, UserRound } from "lucide-react";
import { EditorialPageHeader } from "@/components/EditorialPageHeader";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/DashboardContext";

export function HomeView() {
  const { setCurrentView, startNewTailorSession } = useDashboard();

  return (
    <div className="mx-auto w-full max-w-4xl overflow-y-auto px-6 py-10 sm:px-10 lg:py-16">
      <EditorialPageHeader
        title="Your experience. The right emphasis."
        description="Build a resume around the job you want. Start with your experience, share a job description, then review the result before you apply."
        className="mb-8 max-w-xl"
      />
      <section className="border-primary/25 bg-accent/40 rounded-xl border p-6 sm:p-8" aria-labelledby="new-resume-title">
        <FileText className="text-primary mb-5 size-7" aria-hidden />
        <h2 id="new-resume-title" className="text-xl font-semibold tracking-tight">Have a job in mind?</h2>
        <p className="text-muted-foreground mt-2 max-w-lg text-sm leading-relaxed">Paste the job description into a new chat. Review the tailored PDF, ask for changes, and download when you're ready.</p>
        <Button className="mt-6" size="lg" onClick={startNewTailorSession}>Create a resume</Button>
      </section>
      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        <section aria-labelledby="persona-start-title">
          <UserRound className="text-muted-foreground mb-3 size-5" aria-hidden />
          <h2 id="persona-start-title" className="font-semibold">Start with your experience</h2>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">Add your work, projects, education, and skills to your persona. The assistant uses it across applications.</p>
          <Button className="mt-4" variant="outline" onClick={() => setCurrentView("persona")}>Edit persona</Button>
        </section>
        <section aria-labelledby="instructions-start-title">
          <SlidersHorizontal className="text-muted-foreground mb-3 size-5" aria-hidden />
          <h2 id="instructions-start-title" className="font-semibold">Set your writing preferences</h2>
          <p className="text-muted-foreground mt-2 text-sm leading-relaxed">Adjust the assistant's tone and tailoring rules. Default instructions are already in place.</p>
          <Button className="mt-4" variant="ghost" onClick={() => setCurrentView("instructions")}>Edit instructions</Button>
        </section>
      </div>
    </div>
  );
}
