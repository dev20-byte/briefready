import type { QuoteMessageRef, ThreadMessage } from './types.ts';

/**
 * Deterministically parses pasted multi-message threads (WhatsApp exports,
 * Slack copy-pastes, email blocks, or "Speaker: message" transcripts) while
 * preserving exact character offsets (`start`, `end`) inside the original text.
 * That lets Quote Lock pinpoint WHICH exact message and sender confirmed a point.
 */

interface RawHeaderMatch {
  sender: string;
  timestamp: string;
  headerStart: number;
  bodyStart: number;
}

// WhatsApp bracket format: [12/04/26, 10:02 AM] Maya: Hello there
const WA_BRACKET_RX =
  /^\[(\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?,?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]\s+([^:\n]{1,60}):\s*/;

// WhatsApp dash format: 12/04/2026, 10:02 - Maya: Hello there
const WA_DASH_RX =
  /^(\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?,?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s+[-–]\s+([^:\n]{1,60}):\s*/;

// Slack copy-paste line: Maya Chen  10:05 AM   OR   Maya [10:05 AM]
const SLACK_RX =
  /^([A-Za-z][A-Za-z0-9._' -]{0,45}?)(?:\s{2,}|\s+\[)(\d{1,2}:\d{2}(?:\s*[APap][Mm])?)\]?\s*$/;

// Transcript / chat copy: Client (10:02 AM): Hello   OR   Client: Hello
const SPEAKER_COLON_RX =
  /^([A-Za-z][A-Za-z0-9._' -]{0,35}?)(?:\s*\(([^)\n]{1,30})\))?:\s+(.+)$/;

// Email header start: From: Maya <maya@example.com>
const EMAIL_FROM_RX = /^From:\s*(.+)$/i;
const EMAIL_DATE_RX = /^Date:\s*(.+)$/i;
const EMAIL_SUBJECT_RX = /^Subject:\s*(.+)$/i;

const NON_SPEAKER_PREFIXES = new Set([
  'note',
  'summary',
  'scope',
  'budget',
  'timeline',
  'deadline',
  'pages',
  'features',
  'goal',
  'goals',
  'deliverables',
  'deliverable',
  'requirements',
  'requirement',
  'target',
  'audience',
  'owner',
  'owners',
  'content',
  'payment',
  'payments',
  'subject',
  'date',
  'to',
  'cc',
  'bcc',
  'hi',
  'hello',
  'hey',
  're',
  'fwd',
  'http',
  'https',
  'p.s',
  'ps',
  'update',
  'context',
  'background',
  'example',
  'project',
  'brief',
  'checklist',
  'important',
  'blocker',
]);

function isLikelySpeakerLabel(name: string): boolean {
  const cleaned = name.trim().toLowerCase();
  if (!cleaned || cleaned.length > 42) return false;
  if (NON_SPEAKER_PREFIXES.has(cleaned)) return false;
  // Avoid prose colons like "We need these three pages: Home, About"
  const words = cleaned.split(/\s+/);
  if (words.length > 4) return false;
  return true;
}

export function parseThreadMessages(rawText: string): ThreadMessage[] {
  if (!rawText || !rawText.includes('\n')) return [];

  const lines = rawText.split('\n');
  const lineOffsets: number[] = [];
  let cursor = 0;
  for (const line of lines) {
    lineOffsets.push(cursor);
    cursor += line.length + 1; // +1 for '\n'
  }

  // First try WhatsApp / Slack / Email structured headers
  const headers: RawHeaderMatch[] = [];
  let structuredHits = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmedEnd = line.replace(/\r$/, '');
    const startOffset = lineOffsets[i];

    const waB = trimmedEnd.match(WA_BRACKET_RX);
    if (waB) {
      headers.push({
        timestamp: waB[1].trim(),
        sender: waB[2].trim(),
        headerStart: startOffset,
        bodyStart: startOffset + waB[0].length,
      });
      structuredHits++;
      continue;
    }

    const waD = trimmedEnd.match(WA_DASH_RX);
    if (waD) {
      headers.push({
        timestamp: waD[1].trim(),
        sender: waD[2].trim(),
        headerStart: startOffset,
        bodyStart: startOffset + waD[0].length,
      });
      structuredHits++;
      continue;
    }

    const slack = trimmedEnd.match(SLACK_RX);
    if (slack && isLikelySpeakerLabel(slack[1])) {
      headers.push({
        sender: slack[1].trim(),
        timestamp: slack[2].trim(),
        headerStart: startOffset,
        bodyStart: Math.min(rawText.length, startOffset + line.length + 1),
      });
      structuredHits++;
      continue;
    }

    const fromMatch = trimmedEnd.match(EMAIL_FROM_RX);
    if (fromMatch) {
      let timestamp = '';
      let consumeLines = 1;
      for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
        const nextLine = lines[j].replace(/\r$/, '');
        const dMatch = nextLine.match(EMAIL_DATE_RX);
        const sMatch = nextLine.match(EMAIL_SUBJECT_RX);
        if (dMatch) {
          timestamp = dMatch[1].trim();
          consumeLines = j - i + 1;
        } else if (sMatch) {
          consumeLines = j - i + 1;
        } else if (!nextLine.trim()) {
          consumeLines = j - i + 1;
          break;
        } else {
          break;
        }
      }
      const nextBodyLineIdx = Math.min(lines.length - 1, i + consumeLines);
      const cleanSender = fromMatch[1].replace(/<[^>]+>/g, '').trim() || fromMatch[1].trim();
      headers.push({
        sender: cleanSender.slice(0, 80),
        timestamp: timestamp.slice(0, 60),
        headerStart: startOffset,
        bodyStart: lineOffsets[nextBodyLineIdx] ?? rawText.length,
      });
      structuredHits++;
    }
  }

  // If no strong WhatsApp/Slack/Email pattern, check simple "Speaker: message" transcript (require >= 2 lines)
  if (structuredHits < 2) {
    const colonHeaders: RawHeaderMatch[] = [];
    for (let i = 0; i < lines.length; i++) {
      const trimmedEnd = lines[i].replace(/\r$/, '');
      const m = trimmedEnd.match(SPEAKER_COLON_RX);
      if (!m) continue;
      if (!isLikelySpeakerLabel(m[1])) continue;
      const prefixLen = trimmedEnd.indexOf(':') + 1;
      const leadingWs = trimmedEnd.slice(prefixLen).match(/^\s*/)?.[0].length ?? 0;
      colonHeaders.push({
        sender: m[1].trim(),
        timestamp: (m[2] ?? '').trim(),
        headerStart: lineOffsets[i],
        bodyStart: lineOffsets[i] + prefixLen + leadingWs,
      });
    }
    if (colonHeaders.length >= 2) {
      headers.length = 0;
      headers.push(...colonHeaders);
    } else {
      return [];
    }
  }

  const messages: ThreadMessage[] = [];
  for (let i = 0; i < headers.length; i++) {
    const h = headers[i];
    const nextStart = i + 1 < headers.length ? headers[i + 1].headerStart : rawText.length;
    const rawSlice = rawText.slice(h.bodyStart, nextStart);
    const trimmedLen = rawSlice.trimEnd().length;
    const end = Math.max(h.bodyStart, h.bodyStart + trimmedLen);
    const body = rawText.slice(h.bodyStart, end);
    if (!body.trim()) continue;
    messages.push({
      id: `msg-${i + 1}`,
      index: messages.length + 1,
      sender: h.sender,
      timestamp: h.timestamp,
      body,
      start: h.bodyStart,
      end,
    });
  }

  return messages.length >= 2 ? messages : [];
}

/**
 * Finds the exact message inside a parsed thread containing a verified Quote Lock span.
 */
export function findMessageForSpan(
  messages: ThreadMessage[],
  start: number | null,
  end: number | null
): QuoteMessageRef | undefined {
  if (!messages.length || start === null || end === null) return undefined;
  // Direct overlap match on message body
  const exact =
    messages.find((m) => start >= m.start && start < m.end) ??
    messages.find((m) => end > m.start && start < m.end);
  if (!exact) return undefined;
  return {
    messageIndex: exact.index,
    sender: exact.sender,
    timestamp: exact.timestamp,
  };
}
