import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EditorialPageHeaderProps = {
  title: string;
  description?: string;
  /** When set, shows a back button that invokes this (e.g. () => navigate(-1)) */
  onBack?: () => void;
  showBack?: boolean;
  /** Tighter vertical rhythm for strips above editors */
  compact?: boolean;
  className?: string;
  /** Extra content after the title row (e.g. tabs) */
  children?: ReactNode;
};

export function EditorialPageHeader({
  title,
  description,
  onBack,
  showBack = false,
  compact = false,
  className,
  children,
}: EditorialPageHeaderProps) {
  const hasBack = showBack && onBack;

  return (
    <header
      className={cn(compact ? "mb-0" : "mb-10 md:mb-14", className)}
    >
      <div className="flex items-start gap-2 sm:gap-3">
        {hasBack ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-foreground mt-0.5 -ml-1 shrink-0"
            aria-label="Go back"
            onClick={onBack}
          >
            <ArrowLeft className="size-5" />
          </Button>
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col gap-1 sm:gap-1.5">
          <div className="flex min-w-0 flex-1 items-start gap-3 sm:gap-4">
            <span
              className={cn(
                "bg-primary/80 hidden w-[3px] shrink-0 rounded-full sm:block",
                compact ? "mt-1 h-8" : "mt-1.5 h-10",
              )}
              aria-hidden
            />
            <h1
              className={cn(
                "editorial-title text-foreground",
                compact
                  ? "text-xl leading-tight md:text-2xl"
                  : "text-3xl leading-[1.12] md:text-[2.125rem]",
              )}
            >
              {title}
            </h1>
          </div>
          {description ? (
            <p
              className={cn(
                "text-muted-foreground max-w-prose pl-0 text-sm leading-relaxed sm:pl-[calc(0.75rem+3px)]",
                compact && "text-xs",
              )}
            >
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {children}
    </header>
  );
}
