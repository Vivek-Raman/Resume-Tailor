import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { notifyErrorFromUnknown } from "@/lib/notify-error";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MessageRepository } from "@/lib/db/message";
import { ResumeRepository } from "@/lib/db/resume";

export function ChatsSettingsSection() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cleared, setCleared] = useState(false);

  const clearChats = useMutation({
    mutationFn: async () => {
      await ResumeRepository.init();
      await MessageRepository.init();
      await MessageRepository.deleteAll();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["messages"] });
      setCleared(true);
      setDialogOpen(false);
    },
    onError: (error) => notifyErrorFromUnknown(error),
  });

  const handleConfirm = () => {
    clearChats.mutate();
  };

  return (
    <div className="space-y-4">
      {cleared ? (
        <p role="status" className="text-muted-foreground text-sm">
          All stored chat messages were cleared.
        </p>
      ) : null}
      <p className="text-muted-foreground text-sm">
        Permanently delete all saved tailor conversations from your local
        database. This does not delete your resumes.
      </p>
      <Button
        type="button"
        variant="destructive"
        className="w-full sm:w-auto"
        onClick={() => { clearChats.reset(); setDialogOpen(true); }}
        disabled={clearChats.isPending}
      >
        Clear all chats
      </Button>

      <Dialog open={dialogOpen} onOpenChange={(open) => { if (!clearChats.isPending) setDialogOpen(open); }}>
        <DialogContent showCloseButton={!clearChats.isPending}>
          <DialogHeader>
            <DialogTitle>Clear all chats?</DialogTitle>
            <DialogDescription>
              This permanently removes all stored conversation messages from this
              device. You cannot undo this action.
            </DialogDescription>
          </DialogHeader>
          {clearChats.isError && <p role="alert" className="text-destructive text-sm">Could not clear chats. Try again.</p>}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={clearChats.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirm}
              disabled={clearChats.isPending}
            >
              {clearChats.isPending ? "Clearing…" : "Clear chats"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
