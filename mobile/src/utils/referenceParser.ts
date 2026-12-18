export interface ParsedReference {
  bookName: string;
  chapter: number;
  verse?: number;
  verseEnd?: number;
}

/**
 * Parses common Portuguese Bible references such as:
 * - "João 3:16"
 * - "João 3:16-17"
 * - "1 Coríntios 13:4-7"
 * - "Sl 23"
 * - "Gênesis 1 1"
 * - "Jó 1:1"
 */
export function parseQuickReference(input: string): ParsedReference | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const match = trimmed.match(
    /^([1-3]?\s*[A-Za-zÀ-ÿ]+(?:\s+[A-Za-zÀ-ÿ]+)*)\s+(\d+)(?:[:.\s]+(\d+)(?:\s*[-–]\s*(\d+))?)?$/
  );
  if (!match) return null;

  const bookName = match[1].trim();
  const chapter = Number(match[2]);
  const verse = match[3] ? Number(match[3]) : undefined;
  const verseEnd = match[4] ? Number(match[4]) : undefined;

  if (!Number.isInteger(chapter) || chapter < 1) return null;
  if (verse !== undefined && (!Number.isInteger(verse) || verse < 1)) return null;
  if (
    verseEnd !== undefined &&
    (!Number.isInteger(verseEnd) || verse === undefined || verseEnd < verse)
  ) {
    return null;
  }

  return { bookName, chapter, verse, verseEnd };
}
