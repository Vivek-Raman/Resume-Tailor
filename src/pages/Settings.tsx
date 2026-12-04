import { EditorialPageHeader } from "@/components/EditorialPageHeader";
import { Button } from "@/components/ui/button";
import { useSearchParams, useNavigate } from "react-router-dom";
import { AboutSettingsSection } from "@/components/settings/AboutSettingsSection";
import { ChatsSettingsSection } from "@/components/settings/ChatsSettingsSection";
import { DebugSettingsSection } from "@/components/settings/DebugSettingsSection";
import { AiEndpointSection } from "@/components/settings/AiEndpointSection";
import { AiModelPicker } from "@/components/settings/AiModelPicker";
import {
  AiSettingsProvider,
  useAiSettings,
} from "@/components/settings/AiSettingsContext";
import { ResetAiDialog } from "@/components/settings/ResetAiDialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function SettingsInner() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = ["ai", "chats", "debug", "about"].includes(params.get("tab") ?? "") ? params.get("tab")! : "ai";
  const {
    apiKeySaved,
    loading,
    loadError,
    saveError,
    saveMessage,
    saving,
    verifyLoading,
    handleSave,
    setResetDialogOpen,
    canSubmitAiSettings,
  } = useAiSettings();

  const tabTriggerClass =
    "h-auto flex-1 basis-0 rounded-none px-2 py-3.5 text-sm font-medium tracking-wide group-data-[orientation=horizontal]/tabs:after:-bottom-px sm:px-5";

  return (
    <main className="settings-page text-foreground min-h-svh antialiased">
      <ResetAiDialog />

      <div className="mx-auto w-full max-w-2xl px-5 py-8 md:px-10 md:py-12">
        <EditorialPageHeader
          title="Settings"
          description={apiKeySaved ? "Manage your AI connection and local conversations." : "Choose your AI endpoint and model, then save to start tailoring."}
          showBack
          onBack={() => navigate("/dashboard")}
        />

        <Tabs value={tab} onValueChange={value => setParams({ tab: value }, { replace: true })} className="gap-0">
          <TabsList
            variant="line"
            className="mb-10 flex w-full max-w-full flex-nowrap justify-between gap-0 rounded-none border-0 border-b border-border/60 bg-transparent p-0 group-data-[orientation=horizontal]/tabs:h-auto"
          >
            <TabsTrigger value="ai" className={tabTriggerClass}>
              AI connection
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
                  <p role="alert" className="text-destructive text-sm">{loadError}</p>
                ) : null}
                {loading ? (
                  <p className="text-muted-foreground text-sm">Loading…</p>
                ) : null}

                <AiEndpointSection />
                <AiModelPicker />

                {saveError ? (
                  <p role="alert" className="text-destructive text-sm">{saveError}</p>
                ) : null}
                {saveMessage ? (
                  <p role="status" className="text-muted-foreground text-sm">{saveMessage}</p>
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
                    !canSubmitAiSettings
                  }
                >
                  {saving ? "Saving…" : apiKeySaved ? "Save changes" : "Save and start tailoring"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20 w-full sm:w-auto sm:min-w-28"
                  disabled={loading || saving}
                  onClick={() => setResetDialogOpen(true)}
                >
                  Reset AI connection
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
    <AiSettingsProvider>
      <SettingsInner />
    </AiSettingsProvider>
  );
}
