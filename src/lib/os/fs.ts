import { appLifecycle } from "@/lib/app-lifecycle";
import {
  BaseDirectory,
  copyFile as nativeCopyFile,
  exists,
  mkdir as nativeMkdir,
  readDir,
  readTextFile,
  writeTextFile as nativeWriteTextFile,
  type MkdirOptions,
} from "@tauri-apps/plugin-fs";
import { documentDir, join, resolveResource } from "@tauri-apps/api/path";

import { DEFAULT_AGENT_INSTRUCTIONS } from "@/lib/ai/default-instructions";

// Include native writes that are not editor drafts, such as template seeding.
const copyFile: typeof nativeCopyFile = (...args) => appLifecycle.write(() => nativeCopyFile(...args));
const mkdir: typeof nativeMkdir = (...args) => appLifecycle.write(() => nativeMkdir(...args));
const writeTextFile: typeof nativeWriteTextFile = (...args) => appLifecycle.write(() => nativeWriteTextFile(...args));

/** Keep in sync with `bundle.resources` in `src-tauri/tauri.conf.json`. */
const BUNDLE_TEMPLATE_RESOURCE = "../template";

/** App folder under the user Documents directory (`-dev` in non-production). */
export const APP_DOCS_FOLDER_NAME = import.meta.env.PROD
  ? "resume-tailor"
  : "resume-tailor-dev";

export const APP_DOCS_DIR =
  (await documentDir()) + "/" + APP_DOCS_FOLDER_NAME;

export async function initDirectoriesInDocs() {
  await safeMkdir(APP_DOCS_DIR);
  await Promise.all([
    safeMkdir(`${APP_DOCS_DIR}/content`),
    safeMkdir(`${APP_DOCS_DIR}/template`),
    seedTemplateFromBundle(),
    safeMkdir(`${APP_DOCS_DIR}/resumes`),
    safeMkdir(`${APP_DOCS_DIR}/db`),
  ]);
  await ensureTextFileInDocs(
    "content/prompt.md",
    DEFAULT_AGENT_INSTRUCTIONS,
  );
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
  const entries = await readDir(`${APP_DOCS_DIR}/template`);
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
  return appLifecycle.work("Saving resume template", async () => {
    const fromRel = `${APP_DOCS_DIR}/resumes/${resumeId}/main.tex`;
    const toRel = `${APP_DOCS_DIR}/template/${templateFilename}`;
    if (!(await exists(`${APP_DOCS_DIR}/resumes/${resumeId}/main.tex`))) {
      throw new Error("This resume has no main.tex to save.");
    }
    await copyFile(fromRel, toRel);
  });
}

async function seedTemplateFromBundle() {
  try {
    const overwriteFromBundle = import.meta.env.DEV;
    const templateRoot = await resolveResource(BUNDLE_TEMPLATE_RESOURCE);
    await seedTemplateDirFromBundle(
      templateRoot,
      "template",
      overwriteFromBundle,
    );
  } catch {}
}

function docRelUnderDocuments(relativeUnderAppFolder: string): string {
  return `${APP_DOCS_FOLDER_NAME}/${relativeUnderAppFolder}`;
}

async function seedTemplateDirFromBundle(
  absSrcDir: string,
  relDestUnderApp: string,
  overwriteFromBundle: boolean,
): Promise<void> {
  const entries = await readDir(absSrcDir);
  for (const entry of entries) {
    const absChild = await join(absSrcDir, entry.name);
    const relInApp = `${relDestUnderApp}/${entry.name}`;
    if (entry.isFile) {
      if (overwriteFromBundle || !(await fileExistsInDocs(relInApp))) {
        await copyFile(absChild, docRelUnderDocuments(relInApp), {
          toPathBaseDir: BaseDirectory.Document,
        });
      }
    } else if (entry.isDirectory) {
      await mkdir(docRelUnderDocuments(relInApp), {
        baseDir: BaseDirectory.Document,
        recursive: true,
      });
      await seedTemplateDirFromBundle(
        absChild,
        relInApp,
        overwriteFromBundle,
      );
    }
  }
}

async function safeMkdir(path: string, opts?: MkdirOptions) {
  if (await exists(path)) {
    return;
  }
  await mkdir(path, opts);
}
