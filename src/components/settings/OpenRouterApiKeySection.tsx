import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useOpenRouterSettings } from "@/components/settings/OpenRouterSettingsContext";
import { OPENROUTER_API_BASE } from "@/lib/openrouter-models";

const OPENROUTER_API_KEY_GUIDE_URL = "https://openrouter.ai/docs/api-keys";

export function OpenRouterApiKeySection() {
  const {
    apiKeySaved,
    apiKeyInput,
    loading,
    verifyLoading,
    verifyError,
    onApiKeyInputChange,
    handleVerifyKey,
    apiKeyNeedsVerify,
    apiKeyVerified,
  } = useOpenRouterSettings();

  const trimmedKey = apiKeyInput.trim();
  const showVerifyContinueHint =
    !verifyError && (apiKeyNeedsVerify || (!apiKeySaved && !trimmedKey));

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="openrouter-url">OpenRouter URL</Label>
        <Input
          id="openrouter-url"
          readOnly
          value={OPENROUTER_API_BASE}
          className="bg-muted/50 font-mono text-sm"
          aria-readonly="true"
        />
        <p className="text-muted-foreground text-sm">
          Need a key? See{" "}
          <a
            href={OPENROUTER_API_KEY_GUIDE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-4 hover:no-underline"
          >
            OpenRouter’s guide to API keys
          </a>
          .
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="openrouter-key">OpenRouter API key</Label>
          <span className="text-muted-foreground text-xs" aria-live="polite">
            {apiKeySaved ? "Saved on device" : "Not saved"}
          </span>
        </div>
        <ButtonGroup className="w-full">
          <Input
            id="openrouter-key"
            name="apiKey"
            type="password"
            value={apiKeyInput}
            onChange={(ev) => onApiKeyInputChange(ev.target.value)}
            placeholder={
              apiKeySaved
                ? "Enter a new key to replace the saved one"
                : "sk-or-…"
            }
            autoComplete="off"
            disabled={loading}
          />
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={loading || verifyLoading}
            onClick={() => void handleVerifyKey()}
          >
            {verifyLoading ? "Verifying…" : "Verify key"}
          </Button>
        </ButtonGroup>
        {verifyError ? (
          <p className="text-destructive text-sm">{verifyError}</p>
        ) : apiKeyVerified ? (
          <p className="text-muted-foreground text-sm" role="status">
            Key verified.
          </p>
        ) : showVerifyContinueHint ? (
          <p className="text-muted-foreground text-sm" role="status">
            Verify your API key to continue.
          </p>
        ) : null}
      </div>
    </div>
  );
}
