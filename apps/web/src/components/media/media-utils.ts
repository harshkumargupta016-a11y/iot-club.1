import {
  MAX_IMAGE_UPLOAD_BYTES,
  type ProjectDto,
  type ProjectImageDto,
} from "@iot-club/shared";
import { webEnv } from "../../lib/env";

const ACCEPTED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export function validateClientImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_MIME_TYPES.has(file.type)) {
    return `"${file.name}" has unsupported format. Allowed: JPEG, PNG, WebP.`;
  }
  if (file.size === 0) {
    return `"${file.name}" is empty.`;
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return `"${file.name}" exceeds the 5 MB file size limit.`;
  }
  return null;
}

export function getProjectCoverImage(
  project: Pick<ProjectDto, "images">,
): ProjectImageDto | undefined {
  if (project.images.length === 0) {
    return undefined;
  }
  return project.images.find((img) => img.isCover) ?? project.images[0];
}

export function resolveAssetUrl(url?: string | null): string | null {
  const trimmed = url?.trim();
  if (!trimmed) {
    return null;
  }
  if (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  if (trimmed.startsWith("/")) {
    const base = webEnv.VITE_API_BASE_URL;
    if (base.startsWith("http://") || base.startsWith("https://")) {
      try {
        return new URL(trimmed, new URL(base).origin).toString();
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  return trimmed;
}
