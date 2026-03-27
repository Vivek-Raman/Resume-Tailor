import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { OpenRouterApiKeySection } from "@/components/settings/OpenRouterApiKeySection";
import { OpenRouterModelPicker } from "@/components/settings/OpenRouterModelPicker";
import {
  OpenRouterSettingsProvider,
  useOpenRouterSettings,
} from "@/components/settings/OpenRouterSettingsContext";
import { ResetOpenRouterDialog } from "@/components/settings/ResetOpenRouterDialog";

function SettingsInner() {
  const {
    loading,
    loadError,
    saveError,
    saveMessage,
    saving,
    verifyLoading,
    handleSave,
    setResetDialogOpen,
    canSubmitOpenRouterSettings,
  } = useOpenRouterSettings();

  return (
    <main className="container flex min-h-svh flex-col items-center justify-center px-4 py-10">
      <ResetOpenRouterDialog />

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-xl">Settings</CardTitle>
        </CardHeader>
        <form onSubmit={handleSave}>
          <CardContent className="space-y-4">
            {loadError ? (
              <p className="text-destructive text-sm">{loadError}</p>
            ) : null}
            {loading ? (
              <p className="text-muted-foreground text-sm">Loading…</p>
            ) : null}

            <OpenRouterApiKeySection />
            <OpenRouterModelPicker />

            {saveError ? (
              <p className="text-destructive text-sm">{saveError}</p>
            ) : null}
            {saveMessage ? (
              <p className="text-muted-foreground text-sm">{saveMessage}</p>
            ) : null}
          </CardContent>
          <CardFooter className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              type="submit"
              className="w-full sm:min-w-32 sm:flex-1"
              disabled={
                loading ||
                saving ||
                verifyLoading ||
                !canSubmitOpenRouterSettings
              }
            >
              {saving ? "Saving…" : "Save"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20 w-full sm:min-w-32 sm:flex-1"
              disabled={loading || saving}
              onClick={() => setResetDialogOpen(true)}
            >
              Reset
            </Button>
          </CardFooter>
        </form>
      </Card>
    </main>
  );
}

export function Settings() {
  return (
    <OpenRouterSettingsProvider>
      <SettingsInner />
    </OpenRouterSettingsProvider>
  );
}
