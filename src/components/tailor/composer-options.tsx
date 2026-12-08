import { Combobox } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon, ImageIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InputGroupButton, InputGroupInput, InputGroup } from "@/components/ui/input-group";
import { reasoningEffortLabels, type ReasoningEffort } from "@/lib/ai/settings";
import type { AiModelEntry } from "@/lib/ai-models";

type ComposerOptionsProps = {
  models: AiModelEntry[];
  model: AiModelEntry;
  onModelChange: (model: AiModelEntry) => void;
  modelListStatus: string | undefined;
  effort: ReasoningEffort;
  onEffortChange: (effort: ReasoningEffort) => void;
  disabled: boolean;
};

export function ComposerOptions({
  models, model, onModelChange, modelListStatus, effort, onEffortChange, disabled,
}: ComposerOptionsProps) {
  return (
    <>
      <Combobox.Root
        items={models}
        value={model}
        onValueChange={(value) => { if (value) onModelChange(value); }}
        itemToStringLabel={(item) => item.name}
        itemToStringValue={(item) => item.id}
        filter={(item, query) => `${item.name} ${item.id}`.toLowerCase().includes(query.trim().toLowerCase())}
        isItemEqualToValue={(item, value) => item.id === value.id}
        autoHighlight
        disabled={disabled}
      >
        <Combobox.Trigger
          render={<InputGroupButton size="sm" className="min-w-0 max-w-56 shrink @max-[14rem]/composer:col-span-2 @max-[14rem]/composer:w-full @max-[14rem]/composer:justify-start" />}
          aria-label={`Model: ${model.name}`}
          title={model.id}
        >
          <span className="truncate">{model.name}</span>
          <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner side="top" sideOffset={6} align="start" className="isolate z-50">
            <Combobox.Popup className="cn-menu-target cn-menu-translucent flex max-h-(--available-height) w-80 max-w-(--available-width) flex-col overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10">
              <InputGroup className="m-1 h-8 w-auto shrink-0 border-input/30 bg-input/30 shadow-none">
                <Combobox.Input render={<InputGroupInput className="px-2" />} aria-label="Search models" placeholder="Search models…" />
              </InputGroup>
              {modelListStatus && <Combobox.Status className="px-3 py-1.5 text-xs text-muted-foreground">{modelListStatus}</Combobox.Status>}
              <Combobox.Empty className="px-3 py-2 text-sm text-muted-foreground">No matching models.</Combobox.Empty>
              <Combobox.List className="max-h-72 min-h-0 scroll-py-1 overflow-y-auto overscroll-contain p-1 data-empty:p-0">
                {(item: AiModelEntry) => (
                  <Combobox.Item
                    key={item.id}
                    value={item}
                    className="relative flex min-w-0 cursor-default items-center gap-2 rounded-md py-1.5 pr-8 pl-2 text-sm outline-none select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                  >
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{item.name}</span>
                      {item.name !== item.id && <span className="truncate text-xs text-muted-foreground">{item.id}</span>}
                    </div>
                    {item.supportsImages && <span title="Supports images"><ImageIcon className="size-3.5 text-muted-foreground" aria-label="Supports images" /></span>}
                    <Combobox.ItemIndicator className="absolute right-2"><CheckIcon className="size-4" aria-hidden /></Combobox.ItemIndicator>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={<InputGroupButton size="sm" className="shrink-0 @max-[14rem]/composer:col-span-2 @max-[14rem]/composer:justify-self-start" />}
          disabled={disabled || model.supportsReasoning === false}
          aria-label={`Reasoning effort: ${reasoningEffortLabels[effort]}`}
          title={model.supportsReasoning === false ? "This model uses its default reasoning effort" : "Reasoning effort"}
        >
          <span className="text-muted-foreground @max-[11rem]/composer:hidden">Effort</span>
          {reasoningEffortLabels[effort]}
          <ChevronDownIcon className="size-3.5 text-muted-foreground" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Reasoning effort</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={effort} onValueChange={(value) => onEffortChange(value as ReasoningEffort)}>
              {Object.entries(reasoningEffortLabels).map(([value, label]) => (
                <DropdownMenuRadioItem key={value} value={value} closeOnClick>{label}</DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
