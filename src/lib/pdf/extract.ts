import { extractText } from "unpdf";

export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
}

/**
 * Extracts real per-page text from digital PDFs (including FlateDecode compressed streams
 * and Unicode/Devanagari fonts) using unpdf, with a clean ASCII-stream fallback.
 */
export async function extractPdfPages(buffer: Buffer): Promise<ExtractedPdfPage[]> {
  try {
    // Copy into an independent Uint8Array so pdfjs/unpdf never detaches the caller's Buffer
    const uint8 = new Uint8Array(buffer);
    const result = await extractText(uint8, { mergePages: false });
    const rawPages = Array.isArray(result.text) ? result.text : [String(result.text ?? "")];

    const pages: ExtractedPdfPage[] = rawPages
      .map((txt, idx) => ({
        pageNumber: idx + 1,
        text: (txt ?? "").replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim(),
      }))
      .filter((p) => p.text.length > 0);

    if (pages.length > 0) return pages;
  } catch {
    // Fall back to lightweight stream inspection for malformed/minimal PDFs
  }

  const latin = buffer.toString("latin1");
  const parenMatches = latin.match(/\(([^()\\]{3,200})\)/g) ?? [];
  const cleaned = parenMatches
    .map((m) => m.slice(1, -1).replace(/[^\x20-\x7E\u0900-\u097F]/g, " ").trim())
    .filter((s) => /[a-zA-Z\u0900-\u097F]{2,}/.test(s));

  if (cleaned.length > 0) {
    return [{ pageNumber: 1, text: cleaned.join(" ") }];
  }

  return [];
}
