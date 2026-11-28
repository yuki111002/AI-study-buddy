// Kept at 4 MB to stay safely under Vercel Serverless Functions' 4.5 MB request body limit
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
// Keeps LLM prompt tokens compact so 10-question quiz generation stays in the 3-8s target
export const MAX_STUDY_TEXT_CHARS = 8000;

function trimToTokenBudget(text: string): string {
  const normalized = text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (normalized.length <= MAX_STUDY_TEXT_CHARS) {
    return normalized;
  }

  const sliced = normalized.slice(0, MAX_STUDY_TEXT_CHARS);
  const lastSpace = sliced.lastIndexOf(" ");
  return (lastSpace > MAX_STUDY_TEXT_CHARS - 200 ? sliced.slice(0, lastSpace) : sliced).trim();
}

export interface UploadedNoteFile {
  name: string;
  bytes: Uint8Array;
  type?: string;
}

export async function extractStudyText(input: {
  notes?: string;
  file?: UploadedNoteFile;
}): Promise<string> {
  const parts: string[] = [];

  if (input.notes && input.notes.trim()) {
    parts.push(input.notes.trim());
  }

  if (input.file) {
    const { name, bytes } = input.file;
    if (bytes.byteLength > MAX_UPLOAD_BYTES) {
      throw new Error("Uploaded file exceeds the 4 MB size limit.");
    }

    const lower = name.toLowerCase();
    if (lower.endsWith(".txt")) {
      const decoded = new TextDecoder("utf-8").decode(bytes).trim();
      if (decoded) parts.push(decoded);
    } else if (lower.endsWith(".pdf")) {
      const { extractText } = await import("unpdf");
      const result = await extractText(new Uint8Array(bytes), {
        mergePages: true,
      });
      const pdfText = Array.isArray(result.text)
        ? result.text.join("\n").trim()
        : String(result.text ?? "").trim();
      if (pdfText) parts.push(pdfText);
    } else {
      throw new Error("Only .txt or .pdf files are supported.");
    }
  }

  const combined = trimToTokenBudget(parts.join("\n\n"));
  if (!combined) {
    throw new Error("Please provide study notes or upload a non-empty .txt/.pdf file.");
  }

  return combined;
}
