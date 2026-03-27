import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useOpenRouterSettings } from "@/components/settings/OpenRouterSettingsContext";

export function ResetOpenRouterDialog() {
  const {
    resetDialogOpen,
    setResetDialogOpen,
    saving,
    handleResetConfirm,
  } = useOpenRouterSettings();
  return (
    <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
      <DialogContent showCloseButton>
        <DialogHeader>
          <DialogTitle>Reset OpenRouter settings?</DialogTitle>
          <DialogDescription>
            This removes the saved API key and model from the keychain on this
            device. You can configure them again afterward.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => setResetDialogOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={saving}
            onClick={() => void handleResetConfirm()}
          >
            {saving ? "Resetting…" : "Reset"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
