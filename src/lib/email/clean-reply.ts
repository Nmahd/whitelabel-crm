/**
 * Decodes quoted-printable MIME artifacts (soft line breaks `=\n` and UTF-8 `=XX` sequences)
 * and strips quoted reply history so only the sender's actual message remains.
 */
export function decodeQuotedPrintable(input: string): string {
  if (!input) return '';

  // Remove MIME soft line breaks (`=` at the end of a line)
  let text = input.replace(/=\r?\n/g, '');

  // Decode consecutive `=XX` hex byte sequences as UTF-8
  if (/=[0-9A-Fa-f]{2}/.test(text)) {
    const decoder = new TextDecoder('utf-8', { fatal: false });
    text = text.replace(/(?:=[0-9A-Fa-f]{2})+/g, (match) => {
      const hexPairs = match.slice(1).split('=');
      const bytes = new Uint8Array(hexPairs.map((h) => parseInt(h, 16)));
      return decoder.decode(bytes);
    });
  }

  return text;
}

const REPLY_HEADER_PATTERNS: RegExp[] = [
  // Gmail / Apple Mail: "On Sun, Dec 13, 2026 at 11:28 PM Name <email> wrote:" (even if inline after space)
  /(?:^|\s)On\s+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun),?\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},?\s+\d{4}[\s\S]{0,450}?\bwrote:\s*(?:\n|$)/i,
  // Gmail / Apple Mail: "On 13 Dec 2026 ... wrote:" (line-start)
  /(?:^|\n)[ \t]*On\s+(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|[A-Z][a-z]{2}|\d{1,4})[\s\S]{0,450}?\bwrote:\s*(?:\n|$)/i,
  // Generic single/multi-line "On ... wrote:"
  /(?:^|\n)[ \t]*On\s+[^\n]{8,250}\bwrote:\s*(?:\n|$)/i,
  // Outlook / Exchange separators
  /(?:^|\n)[ \t]*-{2,}\s*Original Message\s*-{2,}[\s\S]*$/i,
  /(?:^|\n)[ \t]*_{10,}[\s\S]*$/,
  /(?:^|\n)[ \t]*From:\s*[^\n]+\n[ \t]*(?:Sent|Date):\s*[^\n]+/i,
  // Forwarded / alternate client markers
  /(?:^|\n)[ \t]*Begin forwarded message:\s*(?:\n|$)/i,
  /(?:^|\n)[ \t]*-{2,}\s*Forwarded message\s*-{2,}[\s\S]*$/i,
];

export function extractCleanReplyText(raw: string): string {
  if (!raw) return '';

  const normalized = decodeQuotedPrintable(raw)
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u00a0\u202f]/g, ' ');

  let cutIndex = normalized.length;

  for (const pattern of REPLY_HEADER_PATTERNS) {
    const match = pattern.exec(normalized);
    if (match && match.index < cutIndex) {
      cutIndex = match.index;
    }
  }

  let cleaned = normalized.slice(0, cutIndex);

  // Strip any remaining quoted lines (`> ...`) if non-quoted content exists before them
  const lines = cleaned.split('\n');
  const firstQuoteLine = lines.findIndex((line) => /^\s*>/.test(line));
  if (firstQuoteLine > 0) {
    const beforeQuote = lines.slice(0, firstQuoteLine).join('\n').trim();
    if (beforeQuote.length > 0) {
      cleaned = beforeQuote;
    }
  }

  cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim();

  if (!cleaned) {
    return normalized.trim();
  }

  return cleaned;
}
