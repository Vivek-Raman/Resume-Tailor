import { EditorialPageHeader } from "@/components/EditorialPageHeader";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { AboutSettingsSection } from "@/components/settings/AboutSettingsSection";
import { ChatsSettingsSection } from "@/components/settings/ChatsSettingsSection";
import { DebugSettingsSection } from "@/components/settings/DebugSettingsSection";
import { OpenRouterApiKeySection } from "@/components/settings/OpenRouterApiKeySection";
import { OpenRouterModelPicker } from "@/components/settings/OpenRouterModelPicker";
import {
  OpenRouterSettingsProvider,
  useOpenRouterSettings,
} from "@/components/settings/OpenRouterSettingsContext";
import { ResetOpenRouterDialog } from "@/components/settings/ResetOpenRouterDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function SettingsInner() {
  const navigate = useNavigate();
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

  const showBack =
    typeof window !== "undefined" && window.history.length > 1;

  const tabTriggerClass =
    "h-auto flex-1 basis-0 rounded-none px-2 py-3.5 text-sm font-medium tracking-wide group-data-[orientation=horizontal]/tabs:after:-bottom-px sm:px-5";

  return (
    <main className="settings-page text-foreground min-h-svh antialiased">
      <ResetOpenRouterDialog />

      <div className="mx-auto w-full max-w-xl px-5 py-10 md:px-10 md:py-16">
        <EditorialPageHeader
          title="Settings"
          showBack={showBack}
          onBack={() => navigate(-1)}
        />

        <Tabs defaultValue="ai" className="gap-0">
          <TabsList
            variant="line"
            className="mb-10 flex w-full max-w-full flex-nowrap justify-between gap-0 rounded-none border-0 border-b border-border/60 bg-transparent p-0 group-data-[orientation=horizontal]/tabs:h-auto"
          >
            <TabsTrigger value="ai" className={tabTriggerClass}>
              AI
            </TabsTrigger>
            <TabsTrigger value="chats" className={tabTriggerClass}>
              Chats
            </TabsTrigger>
            <TabsTrigger value="debug" className={tabTriggerClass}>
              Debug
            </TabsTrigger>
            <TabsTrigger value="about" className={tabTriggerClass}>
              About
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ai" className="mt-0 outline-none">
            <form onSubmit={handleSave} className="space-y-8">
              <div className="space-y-4">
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
              </div>

              <div className="flex flex-col gap-3 border-t border-border/40 pt-8 sm:flex-row sm:items-center sm:gap-4">
                <Button
                  type="submit"
                  className="w-full sm:w-auto sm:min-w-28"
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
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20 w-full sm:w-auto sm:min-w-28"
                  disabled={loading || saving}
                  onClick={() => setResetDialogOpen(true)}
                >
                  Reset
                </Button>
              </div>
            </form>
          </TabsContent>

          <TabsContent value="chats" className="mt-0 outline-none">
            <ChatsSettingsSection />
          </TabsContent>

          <TabsContent value="debug" className="mt-0 outline-none">
            <DebugSettingsSection />
          </TabsContent>

          <TabsContent value="about" className="mt-0 outline-none">
            <AboutSettingsSection />
          </TabsContent>
        </Tabs>
      </div>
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
