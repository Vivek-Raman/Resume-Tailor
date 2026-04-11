import { readTextFileInDocs, writeTextFileInDocs } from "@/lib/os/fs";

/** Relative path under app docs for a resume’s LaTeX source. */
export function resumeMainTexRelativePath(resumeId: number): string {
  return `resumes/${resumeId}/main.tex`;
}

/** Reads `main.tex` for the given resume (file must exist). */
export async function readResumeMainTex(resumeId: number): Promise<string> {
  return readTextFileInDocs(resumeMainTexRelativePath(resumeId));
}

/** Writes `main.tex` for the given resume. */
export async function writeResumeMainTex(
  resumeId: number,
  content: string,
): Promise<void> {
  await writeTextFileInDocs(resumeMainTexRelativePath(resumeId), content);
}
