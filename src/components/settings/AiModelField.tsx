import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAiSettings } from "./AiSettingsContext";

export function AiModelField() {
  const { selectedModel, setSelectedModel, loading, saving } = useAiSettings();

  return (
    <div className="space-y-2">
      <Label htmlFor="ai-model">Model ID</Label>
      <Input
        id="ai-model"
        name="modelId"
        value={selectedModel}
        onChange={(event) => setSelectedModel(event.target.value)}
        placeholder="Enter the model ID from your provider"
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby="ai-model-help"
        disabled={loading || saving}
      />
      <p id="ai-model-help" className="text-muted-foreground text-sm">
        Resume tailoring requires tool calls. Visual PDF review also requires image input support.
      </p>
    </div>
  );
}
