import { SlidersHorizontal, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/context/DashboardContext";

const setupActions = [
  {
    view: "persona",
    label: "Edit persona",
    description: "Add the experience and skills the assistant can draw from.",
    Icon: UserRound,
  },
  {
    view: "instructions",
    label: "Edit instructions",
    description: "Set defaults for tone, length, and what to emphasize.",
    Icon: SlidersHorizontal,
  },
];

export function HomeView() {
  const { setCurrentView, startNewTailorSession } = useDashboard();

  return (
    <div className="@container/overview min-h-0 min-w-0 flex-1 overflow-y-auto">
      <div className="mx-auto grid max-w-5xl gap-9 px-6 py-12 @[38rem]/overview:px-10 @[50rem]/overview:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] @[50rem]/overview:items-center @[50rem]/overview:gap-12 @[50rem]/overview:py-24">
        <section aria-labelledby="overview-title">
          <h1 id="overview-title" className="editorial-title max-w-[14ch] text-[clamp(2.125rem,5.5cqw,3.5rem)] leading-[1.12] text-balance">
            Tailor a resume to the job
          </h1>
          <p className="text-muted-foreground mt-4 max-w-[27rem] leading-relaxed text-pretty">
            Paste a job description to draft a resume from your experience. Review the draft, ask for changes, and download the PDF when you’re ready.
          </p>
          <Button type="button" className="mt-7" size="lg" onClick={startNewTailorSession}>
            Create a resume
          </Button>
        </section>
        <aside aria-label="Resume setup" className="grid gap-2 border-t pt-4 @[50rem]/overview:border-s @[50rem]/overview:border-t-0 @[50rem]/overview:ps-6 @[50rem]/overview:pt-0">
          {setupActions.map(({ view, label, description, Icon }) => (
            <Button
              key={view}
              type="button"
              variant="ghost"
              className="h-auto min-h-16 w-full items-start justify-start gap-3 px-3 py-3 text-start whitespace-normal"
              aria-label={label}
              aria-describedby={`overview-${view}-description`}
              onClick={() => setCurrentView(view)}
            >
              <Icon className="text-muted-foreground mt-0.5 size-5" aria-hidden />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="font-semibold">{label}</span>
                <span id={`overview-${view}-description`} className="text-muted-foreground font-normal leading-relaxed">
                  {description}
                </span>
              </span>
            </Button>
          ))}
        </aside>
      </div>
    </div>
  );
}
