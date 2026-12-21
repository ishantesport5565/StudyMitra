import { describe, expect, it } from "vitest";
import { extractPdfPages } from "../../src/lib/pdf/extract";
import { FallbackAIProvider } from "../../src/lib/ai/fallback-provider";

describe("PDF Extraction & Syllabus Structuring", () => {
  it("extracts real page text from a PDF buffer and structures chapters & topics", async () => {
    const pdfBuf = Buffer.from(
      "%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /Contents 4 0 R >> endobj\n4 0 obj << /Length 220 >> stream\nBT /F1 12 Tf 72 720 Td (Chapter 1: First Law of Thermodynamics. Energy can neither be created nor destroyed. Formula dQ = dU + dW.) Tj ET\nendstream endobj\n%%EOF\n",
      "latin1"
    );

    const origLen = pdfBuf.length;
    const pages = await extractPdfPages(pdfBuf);
    expect(pdfBuf.length).toBe(origLen);
    expect(pdfBuf.toString("base64").length).toBeGreaterThan(20);
    expect(pages.length).toBeGreaterThan(0);
    expect(pages[0].text).toContain("Thermodynamics");

    const provider = new FallbackAIProvider();
    const res = await provider.ingestFiles(
      [{ fileName: "thermo.pdf", mimeType: "application/pdf", buffer: pdfBuf }],
      { subjectTitle: "Physics", classLevel: "class_11", examGoal: "Boards", userId: "u1" }
    );

    expect(res.data.pages.length).toBeGreaterThan(0);
    expect(res.data.chapters.length).toBeGreaterThan(0);
    expect(res.data.chapters[0].topics.length).toBeGreaterThan(0);
    expect(res.data.pages[0].extractedText).toContain("Thermodynamics");
  });
});
