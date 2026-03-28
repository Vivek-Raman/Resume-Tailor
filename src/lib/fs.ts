import {
  exists,
  mkdir,
  readTextFile,
  writeTextFile,
  type MkdirOptions,
} from "@tauri-apps/plugin-fs";
import { documentDir } from "@tauri-apps/api/path";

export const APP_DOCS_DIR = (await documentDir()) + "/resume-tailor";

export async function initDirectoriesInDocs() {
  await safeMkdir(APP_DOCS_DIR);
  return await Promise.all([
    safeMkdir(`${APP_DOCS_DIR}/content`),
    safeMkdir(`${APP_DOCS_DIR}/template`),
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

async function safeMkdir(path: string, opts?: MkdirOptions) {
  if (await exists(path)) {
    return;
  }
  await mkdir(path, opts);
}
