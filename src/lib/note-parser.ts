// Kept at 4 MB to stay safely under Vercel Serverless Functions' 4.5 MB request body limit
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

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

  const combined = parts.join("\n\n").trim();
  if (!combined) {
    throw new Error("Please provide study notes or upload a non-empty .txt/.pdf file.");
  }

  return combined;
}
