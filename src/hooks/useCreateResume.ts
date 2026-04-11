import { ResumeRepository, type Resume } from "@/lib/db/resume";
import {
  copyDefaultTemplateMainTexToResume,
  ensureResumeDirInDocs,
} from "@/lib/os/fs";
import { useCallback } from "react";

export function useCreateResume() {
  return useCallback(async (resume: Resume): Promise<number> => {
    const id = await ResumeRepository.create(resume);
    await ensureResumeDirInDocs(id);
    await copyDefaultTemplateMainTexToResume(id);
    return id;
  }, []);
}
