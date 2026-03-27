import { ChevronsUpDownIcon, Ticket } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ModelSelector,
  ModelSelectorContent,
  ModelSelectorEmpty,
  ModelSelectorGroup,
  ModelSelectorInput,
  ModelSelectorItem,
  ModelSelectorList,
  ModelSelectorLogo,
  ModelSelectorName,
  ModelSelectorTrigger,
} from "@/components/ai-elements/model-selector";
import { useOpenRouterSettings } from "@/components/settings/OpenRouterSettingsContext";
import { groupModelsByProvider } from "@/lib/openrouter-models";
import { cn } from "@/lib/utils";

export function OpenRouterModelPicker() {
  const {
    models,
    modelsLoading,
    modelsError,
    selectedModel,
    setSelectedModel,
    loading,
    modelPickerOpen,
    handleModelPickerOpenChange,
  } = useOpenRouterSettings();
  const [freeOnly, setFreeOnly] = useState(false);
  const filteredModels = useMemo(
    () => (freeOnly ? models.filter((m) => m.isFree) : models),
    [models, freeOnly],
  );
  const grouped = groupModelsByProvider(filteredModels);
  const selectedLabel =
    models.find((m) => m.id === selectedModel)?.name ?? selectedModel;

  return (
    <div className="space-y-2">
      <Label>Language Model</Label>
      <ModelSelector
        open={modelPickerOpen}
        onOpenChange={handleModelPickerOpenChange}
      >
        <ModelSelectorTrigger asChild>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            className="w-full justify-between font-normal"
            aria-expanded={modelPickerOpen}
          >
            <span className="truncate text-left">
              {selectedModel
                ? selectedLabel || selectedModel
                : "Select a model…"}
            </span>
            <ChevronsUpDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </ModelSelectorTrigger>
        <ModelSelectorContent className="sm:max-w-lg" title="Choose a model">
          <ModelSelectorInput
            placeholder="Search models…"
            disabled={modelsLoading}
            suffix={
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "text-muted-foreground size-8 shrink-0",
                      freeOnly && "bg-accent text-accent-foreground",
                    )}
                    aria-pressed={freeOnly}
                    aria-label="Free models only"
                    disabled={modelsLoading}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setFreeOnly((v) => !v);
                    }}
                  >
                    <Ticket className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">Free models only</TooltipContent>
              </Tooltip>
            }
          />
          <ModelSelectorList>
            {modelsLoading ? (
              <div
                className="px-2 py-2"
                role="status"
                aria-label="Loading models"
              >
                <div className="space-y-3">
                  {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="flex items-center gap-2 py-1">
                      <Skeleton className="size-4 shrink-0 rounded-full" />
                      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <Skeleton className="h-4 w-[min(100%,12rem)]" />
                        <Skeleton className="h-3 w-[min(100%,8rem)]" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : modelsError ? (
              <ModelSelectorEmpty>{modelsError}</ModelSelectorEmpty>
            ) : (
              <>
                <ModelSelectorEmpty>No models match.</ModelSelectorEmpty>
                {grouped.map(({ provider, models: providerModels }) => (
                  <ModelSelectorGroup key={provider} heading={provider}>
                    {providerModels.map((m) => (
                      <ModelSelectorItem
                        key={m.id}
                        value={`${m.id} ${m.name}`}
                        onSelect={() => {
                          setSelectedModel(m.id);
                          handleModelPickerOpenChange(false);
                        }}
                      >
                        <ModelSelectorLogo
                          provider={provider}
                          className="size-4"
                        />
                        <ModelSelectorName>{m.name}</ModelSelectorName>
                        <span className="text-muted-foreground max-w-[40%] truncate text-xs">
                          {m.id}
                        </span>
                      </ModelSelectorItem>
                    ))}
                  </ModelSelectorGroup>
                ))}
              </>
            )}
          </ModelSelectorList>
        </ModelSelectorContent>
      </ModelSelector>
    </div>
  );
}
