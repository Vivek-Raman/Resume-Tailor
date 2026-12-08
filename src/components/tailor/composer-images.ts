import { generateId, type FileUIPart } from "ai";

export const imageTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
export const maxImages = 4;
export const maxImageBytes = 5 * 1024 * 1024;

export type ComposerImage = { id: string; part: FileUIPart };

export function readComposerImage(file: File): Promise<ComposerImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const readError = () => reject(new Error(`Could not read ${file.name || "the image"}.`));
    reader.onerror = readError;
    reader.onabort = readError;
    reader.onload = () => {
      if (typeof reader.result !== "string") return readError();
      resolve({
        id: generateId(),
        part: { type: "file", mediaType: file.type, filename: file.name || undefined, url: reader.result },
      });
    };
    reader.readAsDataURL(file);
  });
}
