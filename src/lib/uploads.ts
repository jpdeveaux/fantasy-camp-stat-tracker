import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const uploadRoot = path.join(process.cwd(), "public", "uploads");

export async function saveUpload(file: FormDataEntryValue | null, prefix: string) {
  if (!(file instanceof File) || file.size === 0) {
    return null;
  }

  const extension = extensionForFile(file);
  const fileName = `${prefix}-${randomUUID()}${extension}`;
  await mkdir(uploadRoot, { recursive: true });
  await writeFile(path.join(uploadRoot, fileName), Buffer.from(await file.arrayBuffer()));

  return `/uploads/${fileName}`;
}

function extensionForFile(file: File) {
  if (file.name.includes(".")) {
    const extension = path.extname(file.name).toLowerCase();
    if (extension.length <= 8) return extension;
  }

  if (file.type === "image/png") return ".png";
  if (file.type === "image/webp") return ".webp";
  if (file.type === "image/gif") return ".gif";
  return ".jpg";
}
