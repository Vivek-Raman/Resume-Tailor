import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAiSettings } from "@/components/settings/AiSettingsContext";

export function AiEndpointSection() {
  const {
    baseURL,
    onBaseURLChange,
    endpointError,
    isOpenRouterEndpoint,
    apiKeySaved,
    apiKeyInput,
    loading,
    saving,
    verifyLoading,
    verifyError,
    onApiKeyInputChange,
    handleTestConnection,
    connectionVerified,
  } = useAiSettings();

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="ai-base-url">API base URL</Label>
        <Input
          id="ai-base-url"
          name="baseURL"
          type="url"
          value={baseURL}
          onChange={(event) => onBaseURLChange(event.target.value)}
          placeholder="https://api.example.com/v1"
          className="font-mono text-sm"
          autoCapitalize="none"
          spellCheck={false}
          disabled={loading || saving}
          aria-invalid={Boolean(endpointError)}
          aria-describedby="ai-base-url-help"
        />
        <p id="ai-base-url-help" className="text-muted-foreground text-sm">
          Use an OpenAI-compatible API base URL, including its version path,
          such as /v1. Local servers can use http://localhost.
          Changing the URL clears the key and model fields.
        </p>
        {endpointError ? <p role="alert" className="text-destructive text-sm">{endpointError}</p> : null}
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="ai-key">API key{isOpenRouterEndpoint ? "" : " (optional)"}</Label>
          <span className="text-muted-foreground text-xs" aria-live="polite">
            {apiKeySaved ? "Saved on device" : "Not saved"}
          </span>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <Input
            id="ai-key"
            name="apiKey"
            type="password"
            value={apiKeyInput}
            onChange={(event) => onApiKeyInputChange(event.target.value)}
            placeholder={isOpenRouterEndpoint ? "sk-or-…" : "Leave blank if your server requires no key"}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={Boolean(verifyError)}
            disabled={loading || saving}
          />
          <Button
            type="button"
            variant="outline"
            className="shrink-0"
            disabled={loading || saving || verifyLoading || Boolean(endpointError)}
            onClick={() => void handleTestConnection()}
          >
            {verifyLoading ? "Testing…" : "Test connection"}
          </Button>
        </div>
        <p className="text-muted-foreground text-sm">
          Connection testing is optional. You can save settings even if your
          server does not support listing models.
        </p>
        {verifyError ? (
          <p role="alert" className="text-destructive text-sm">{verifyError}</p>
        ) : connectionVerified ? (
          <p className="text-muted-foreground text-sm" role="status">
            Endpoint access verified.
          </p>
        ) : null}
      </div>
    </div>
  );
}
