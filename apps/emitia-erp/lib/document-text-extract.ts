export async function extractDocumentText(
  buffer: ArrayBuffer,
  mimeType: string,
): Promise<string | null> {
  if (mimeType !== 'application/pdf') return null;

  try {
    const pdfModule = await import('pdf-parse');
    const buf = Buffer.from(buffer);

    if ('PDFParse' in pdfModule && typeof pdfModule.PDFParse === 'function') {
      const parser = new pdfModule.PDFParse({ data: buf });
      const result = await parser.getText();
      const text = String(result?.text || '').replace(/\s+/g, ' ').trim();
      return text.length > 20 ? text : null;
    }

    const pdfParse = (pdfModule as unknown as { default?: (input: Buffer) => Promise<{ text?: string }> }).default;
    if (!pdfParse) return null;

    const data = await pdfParse(buf);
    const text = (data.text || '').replace(/\s+/g, ' ').trim();
    return text.length > 20 ? text : null;
  } catch (err) {
    console.warn('[Document Extract] PDF parse error:', (err as Error).message);
    return null;
  }
}
