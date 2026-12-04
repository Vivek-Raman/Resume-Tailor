import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useAiSettings } from "@/components/settings/AiSettingsContext";

export function ResetAiDialog() {
  const {
    resetDialogOpen,
    setResetDialogOpen,
    saving,
    handleResetConfirm,
  } = useAiSettings();
  return (
    <Dialog open={resetDialogOpen} onOpenChange={(open) => { if (!saving) setResetDialogOpen(open); }}>
      <DialogContent showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>Reset AI settings?</DialogTitle>
          <DialogDescription>
            This removes the saved endpoint, API key, and model from this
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
            {saving ? "Resetting…" : "Reset AI connection"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
