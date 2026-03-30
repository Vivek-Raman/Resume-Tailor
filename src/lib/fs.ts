import {
  copyFile,
  exists,
  mkdir,
  readDir,
  readTextFile,
  writeTextFile,
  BaseDirectory,
  type MkdirOptions,
} from "@tauri-apps/plugin-fs";
import { documentDir } from "@tauri-apps/api/path";

export const APP_DOCS_DIR = (await documentDir()) + "/resume-tailor";

export async function initDirectoriesInDocs() {
  await safeMkdir(APP_DOCS_DIR);
  return await Promise.all([
    safeMkdir(`${APP_DOCS_DIR}/content`),
    safeMkdir(`${APP_DOCS_DIR}/template`),
    seedTemplateFromBundle(),
    safeMkdir(`${APP_DOCS_DIR}/resumes`),
    safeMkdir(`${APP_DOCS_DIR}/db`),
  ]);
}

export async function fileExistsInDocs(relativePath: string) {
  return await exists(`${APP_DOCS_DIR}/${relativePath}`);
}

export async function readTextFileInDocs(relativePath: string): Promise<string> {
  return await readTextFile(`${APP_DOCS_DIR}/${relativePath}`);
}

export async function writeTextFileInDocs(
  relativePath: string,
  content: string,
): Promise<void> {
  await writeTextFile(`${APP_DOCS_DIR}/${relativePath}`, content);
}

export async function ensureTextFileInDocs(
  relativePath: string,
  initialContent = "",
): Promise<void> {
  const full = `${APP_DOCS_DIR}/${relativePath}`;
  if (!(await exists(full))) {
    await writeTextFile(full, initialContent);
  }
}

export async function ensureResumeDirInDocs(resumeId: number): Promise<void> {
  await safeMkdir(`${APP_DOCS_DIR}/resumes/${resumeId}`);
}

/** Copies `template/1.tex` from the app docs template dir to `resumes/<id>/main.tex`. */
export async function copyDefaultTemplateMainTexToResume(
  resumeId: number,
): Promise<void> {
  const fromRel = `${APP_DOCS_DIR}/template/1.tex`;
  const toRel = `${APP_DOCS_DIR}/resumes/${resumeId}/main.tex`;
  if (!(await fileExistsInDocs("template/1.tex"))) {
    throw new Error("Default template template/1.tex not found in app data.");
  }
  await copyFile(fromRel, toRel);
}

/** Filenames (not paths) of regular files in the app `template/` directory under Documents. */
export async function listTemplateFilenamesInDocs(): Promise<string[]> {
  const entries = await readDir("resume-tailor/template", {
    baseDir: BaseDirectory.Document,
  });
  return entries
    .filter((e) => e.isFile)
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
}

/** Overwrites `template/<templateFilename>` with this resume’s `main.tex`. */
export async function copyResumeMainTexToTemplate(
  resumeId: number,
  templateFilename: string,
): Promise<void> {
  const fromRel = `resume-tailor/resumes/${resumeId}/main.tex`;
  const toRel = `resume-tailor/template/${templateFilename}`;
  if (!(await exists(`${APP_DOCS_DIR}/resumes/${resumeId}/main.tex`))) {
    throw new Error("This resume has no main.tex to save.");
  }
  await copyFile(fromRel, toRel, {
    fromPathBaseDir: BaseDirectory.Document,
    toPathBaseDir: BaseDirectory.Document,
  });
}

/** Copies bundled `template/` (see repo root `template/`) into the docs template dir; skips files that already exist. */
async function seedTemplateFromBundle() {
  try {
    await seedTemplateDirFromBundle("template", "template");
  } catch {
    // Missing or unreadable bundle (e.g. misconfigured dev); docs dirs still work.
  }
}

async function seedTemplateDirFromBundle(
  relSrc: string,
  relDestUnderApp: string,
): Promise<void> {
  const entries = await readDir(relSrc, { baseDir: BaseDirectory.Resource });
  for (const entry of entries) {
    const from = `${relSrc}/${entry.name}`;
    const relUnderApp = `${relDestUnderApp}/${entry.name}`;
    const toDoc = `${APP_DOCS_DIR}/${relUnderApp}`;
    if (entry.isFile) {
      if (!(await fileExistsInDocs(relUnderApp))) {
        await copyFile(from, toDoc, {
          fromPathBaseDir: BaseDirectory.Resource,
          toPathBaseDir: BaseDirectory.Document,
        });
      }
    } else if (entry.isDirectory) {
      await safeMkdir(`${APP_DOCS_DIR}/${relUnderApp}`);
      await seedTemplateDirFromBundle(from, relUnderApp);
    }
  }
}

async function safeMkdir(path: string, opts?: MkdirOptions) {
  if (await exists(path)) {
    return;
  }
  await mkdir(path, opts);
}
