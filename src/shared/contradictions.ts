import type { ContradictionFlag } from './types.ts';

interface ContradictionRule {
  id: string;
  title: string;
  patternA: RegExp;
  patternB: RegExp;
  detail: string;
  severity: 'high' | 'medium';
}

const CONTRADICTION_RULES: ContradictionRule[] = [
  {
    id: 'simple-vs-complex',
    title: '“Simple” scope vs. complex features',
    patternA: /\b(simple|basic|small|minimal|tiny|quick\s+one[- ]?pager|landing\s+page|1[- ]?page|2[- ]?page)\b/i,
    patternB:
      /\b(multi[- ]?vendor|marketplace|subscriptions?|real[- ]?time\s+chat|mobile\s+apps?|ios\s+and\s+android|admin\s+dashboard|role[- ]?based|inventory\s+sync|erp|crm\s+integration|custom\s+analytics|multi[- ]?currency|ai\s+chatbot)\b/i,
    detail:
      'The request calls the project simple or small, yet asks for multi-step backend, marketplace, or app-level features. Clarify MVP boundaries before quoting.',
    severity: 'high',
  },
  {
    id: 'rush-vs-no-rush',
    title: 'Conflicting timeline urgency',
    patternA: /\b(asap|urgent|tomorrow|48\s*hours?|this\s+friday|by\s+friday|next\s+2\s+days?|immediately)\b/i,
    patternB: /\b(no\s+rush|take\s+your\s+time|whenever|flexible\s+timeline|no\s+deadline|not\s+urgent|next\s+quarter)\b/i,
    detail:
      'The message mixes urgent deadline language with relaxed timing language. Confirm the single true target launch date.',
    severity: 'high',
  },
  {
    id: 'low-budget-vs-heavy-scope',
    title: 'Low budget vs. large deliverable scope',
    patternA: /\b(under\s*[$£€₹]\s?(?:[1-4]\d{2}|500)|tiny\s+budget|very\s+low\s+budget|almost\s+nothing|shoe[- ]?string|free\s+for\s+now|exposure)\b/i,
    patternB:
      /\b(e-?commerce|online\s+payments?|marketplace|booking\s+system|mobile\s+app|custom\s+dashboard|full\s+rebrand|seo\s+campaign|membership\s+portal|10\+?\s*pages?)\b/i,
    detail:
      'Budget expectations appear far below the typical effort required for the requested features. Align on phased scope or realistic budget upfront.',
    severity: 'high',
  },
  {
    id: 'content-ready-vs-needed',
    title: 'Conflicting content ownership',
    patternA: /\b(everything\s+is\s+ready|all\s+copy\s+(?:is\s+)?ready|we\s+have\s+all\s+(?:content|copy|photos|assets))\b/i,
    patternB: /\b(write\s+(?:all\s+)?the\s+copy|need\s+copywriting|still\s+need\s+to\s+write|haven'?t\s+written|placeholder\s+text|tbd\s+photos|no\s+logo\s+yet)\b/i,
    detail:
      'Parts of the message state assets are ready while another sentence asks for copywriting or missing assets. Confirm who owns each asset and due dates.',
    severity: 'medium',
  },
  {
    id: 'fixed-vs-unlimited',
    title: 'Fixed scope vs. open-ended revisions',
    patternA: /\b(fixed\s+price|strict\s+budget|exact\s+quote|no\s+surprises)\b/i,
    patternB: /\b(unlimited\s+revisions?|change\s+as\s+we\s+go|figure\s+(?:it\s+)?out\s+later|keep\s+tweaking|open[- ]?ended)\b/i,
    detail:
      'A fixed price conflicts with unlimited or undefined changes. Agree on revision rounds and a change-request rule before work begins.',
    severity: 'medium',
  },
  {
    id: 'no-payments-vs-checkout',
    title: 'Conflicting payment requirement',
    patternA: /\b(no\s+payments?|informational\s+only|brochure\s+site|just\s+showcase)\b/i,
    patternB: /\b(checkout|stripe|paypal|online\s+payments?|credit\s+cards?|buy\s+now|paid\s+bookings?|deposit)\b/i,
    detail:
      'The message describes an informational-only site in one place but mentions checkout, deposits, or payments elsewhere.',
    severity: 'high',
  },
];

export function detectContradictions(text: string): ContradictionFlag[] {
  const found: ContradictionFlag[] = [];
  for (const rule of CONTRADICTION_RULES) {
    const matchA = text.match(rule.patternA);
    const matchB = text.match(rule.patternB);
    if (matchA && matchB) {
      found.push({
        id: `contra-${rule.id}`,
        title: rule.title,
        detail: rule.detail,
        excerptA: matchA[0].trim(),
        excerptB: matchB[0].trim(),
        severity: rule.severity,
      });
    }
  }
  return found;
}
