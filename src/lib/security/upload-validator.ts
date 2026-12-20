import { APP_CONFIG } from "../../../config/app.config";

export interface ValidatedUpload {
  ok: boolean;
  error?: string;
  fileType?: "pdf" | "image";
  sanitizedName?: string;
}

const EXECUTABLE_PREFIXES = [
  [0x4d, 0x5a], // Windows PE/MZ executable
  [0x7f, 0x45, 0x4c, 0x46], // ELF binary
  [0x50, 0x4b, 0x03, 0x04], // ZIP/JAR/DOCX disguised as PDF/image
];

export function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "study-upload";
}

export function validateUploadedFile(
  fileName: string,
  mimeType: string,
  buffer: Buffer,
  limits?: { maxPdfMb?: number; maxImageMb?: number }
): ValidatedUpload {
  if (!buffer || buffer.length === 0) {
    return { ok: false, error: `"${fileName}" is empty (0 bytes).` };
  }

  for (const sig of EXECUTABLE_PREFIXES) {
    if (sig.every((byte, idx) => buffer[idx] === byte)) {
      return { ok: false, error: `"${fileName}" failed security check (unsupported binary signature).` };
    }
  }

  const maxPdfBytes = (limits?.maxPdfMb ?? APP_CONFIG.upload.maxPdfSizeMb) * 1024 * 1024;
  const maxImgBytes = (limits?.maxImageMb ?? APP_CONFIG.upload.maxImageSizeMb) * 1024 * 1024;
  const sanitizedName = sanitizeFileName(fileName);

  // PDF validation
  if (mimeType === "application/pdf" || sanitizedName.toLowerCase().endsWith(".pdf")) {
    if (buffer.length > maxPdfBytes) {
      return {
        ok: false,
        error: `"${fileName}" exceeds the ${limits?.maxPdfMb ?? APP_CONFIG.upload.maxPdfSizeMb} MB PDF limit.`,
      };
    }
    const head = buffer.subarray(0, 1024).toString("latin1");
    if (!head.includes("%PDF-")) {
      return { ok: false, error: `"${fileName}" does not appear to be a valid PDF file.` };
    }
    // Check for an actual PDF trailer /Encrypt object reference (avoids false positives on XMP metadata)
    const tail = buffer.subarray(Math.max(0, buffer.length - 8192)).toString("latin1");
    if (/\/Encrypt\s+\d+\s+\d+\s+R\b/.test(tail) || /\/Encrypt\s*<</.test(tail)) {
      return {
        ok: false,
        error: `"${fileName}" is password-protected/encrypted. Please unlock or print it as a standard PDF first.`,
      };
    }
    return { ok: true, fileType: "pdf", sanitizedName };
  }

  // Image validation (JPEG, PNG, WebP, HEIC)
  const isAllowedImageMime = (APP_CONFIG.upload.allowedImageMimeTypes as readonly string[]).includes(mimeType);
  if (isAllowedImageMime || /\.(jpe?g|png|webp|heic)$/i.test(sanitizedName)) {
    if (buffer.length > maxImgBytes) {
      return {
        ok: false,
        error: `"${fileName}" exceeds the ${limits?.maxImageMb ?? APP_CONFIG.upload.maxImageSizeMb} MB image limit.`,
      };
    }
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    const isPng =
      buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    const isWebp =
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP";
    const isHeic = buffer.subarray(4, 8).toString("ascii") === "ftyp";

    if (!isJpeg && !isPng && !isWebp && !isHeic) {
      return { ok: false, error: `"${fileName}" has invalid image bytes. Upload a clean JPG, PNG, or WebP photo.` };
    }
    return { ok: true, fileType: "image", sanitizedName };
  }

  // Allow plain UTF-8 .txt/.md study notes for quick text uploads
  if (mimeType === "text/plain" || /\.(txt|md)$/i.test(sanitizedName)) {
    if (buffer.length > maxImgBytes) {
      return { ok: false, error: `"${fileName}" is too large.` };
    }
    return { ok: true, fileType: "pdf", sanitizedName };
  }

  return {
    ok: false,
    error: `Unsupported file type for "${fileName}". Upload PDF, JPG, PNG, or WebP files.`,
  };
}
