import type {
  AnalyzeResponse,
  BriefItem,
  ClientQuestion,
  DeliverableCheck,
  DiffEntry,
  DiffResponse,
  ItemCategory,
  VagueFlag,
} from './types.ts';
import { VAGUE_TERM_RULES, detectPossibleInjection } from './vagueTerms.ts';

function normalizeSpaces(input: string): string {
  return input.replace(/\s+/g, ' ').trim();
}

export interface QuoteMatch {
  found: boolean;
  exactQuote: string;
  start: number | null;
  end: number | null;
}

/**
 * Verifies a proposed quote appears verbatim inside `sourceText`.
 * First checks an exact substring match, then case-insensitive exact span,
 * then whitespace-collapsed span mapped back to the original slice.
 * Never invents or fuzzy-approves paraphrases!
 */
export function findExactQuote(sourceText: string, proposedQuote: string): QuoteMatch {
  const trimmed = proposedQuote.trim().replace(/^["'“”]+|["'“”]+$/g, '').trim();
  if (!trimmed || trimmed.length < 2) {
    return { found: false, exactQuote: '', start: null, end: null };
  }

  // 1. Direct case-sensitive substring match
  const exactIdx = sourceText.indexOf(trimmed);
  if (exactIdx !== -1) {
    return {
      found: true,
      exactQuote: sourceText.slice(exactIdx, exactIdx + trimmed.length),
      start: exactIdx,
      end: exactIdx + trimmed.length,
    };
  }

  // 2. Direct case-insensitive substring match (returns exact original casing!)
  const lowerIdx = sourceText.toLowerCase().indexOf(trimmed.toLowerCase());
  if (lowerIdx !== -1) {
    return {
      found: true,
      exactQuote: sourceText.slice(lowerIdx, lowerIdx + trimmed.length),
      start: lowerIdx,
      end: lowerIdx + trimmed.length,
    };
  }

  // 3. Whitespace-normalized match (handles line breaks inside a copied quote)
  const targetNorm = normalizeSpaces(trimmed).toLowerCase();
  if (targetNorm.length >= 2) {
    const mapIndices: number[] = [];
    let normChars = '';
    let prevSpace = true;
    for (let i = 0; i < sourceText.length; i++) {
      const ch = sourceText[i];
      const isSpace = /\s/.test(ch);
      if (isSpace) {
        if (!prevSpace) {
          normChars += ' ';
          mapIndices.push(i);
          prevSpace = true;
        }
      } else {
        normChars += ch.toLowerCase();
        mapIndices.push(i);
        prevSpace = false;
      }
    }
    const normIdx = normChars.indexOf(targetNorm);
    if (normIdx !== -1) {
      const start = mapIndices[normIdx];
      const endCharIndex = mapIndices[normIdx + targetNorm.length - 1];
      const end = endCharIndex + 1;
      return {
        found: true,
        exactQuote: sourceText.slice(start, end),
        start,
        end,
      };
    }
  }

  return { found: false, exactQuote: '', start: null, end: null };
}

/**
 * Deterministically scans text for all vague terms from the curated list.
 */
export function scanVagueTerms(
  text: string,
  source: 'original' | 'reply' = 'original'
): VagueFlag[] {
  const flags: VagueFlag[] = [];
  const usedRanges: Array<[number, number]> = [];

  for (const rule of VAGUE_TERM_RULES) {
    const rx = new RegExp(rule.pattern.source, rule.pattern.flags);
    let match: RegExpExecArray | null;
    while ((match = rx.exec(text)) !== null) {
      const start = match.index;
      const end = match.index + match[0].length;
      const overlaps = usedRanges.some(([s, e]) => start < e && end > s);
      if (!overlaps) {
        usedRanges.push([start, end]);
        flags.push({
          id: `vague-${source}-${start}-${end}`,
          term: text.slice(start, end),
          start,
          end,
          why: rule.why,
          ask: rule.ask,
          source,
        });
      }
      if (match.index === rx.lastIndex) rx.lastIndex++;
    }
  }

  return flags.sort((a, b) => a.start - b.start);
}

/**
 * Core Quote Lock enforcement:
 * - No exact quote in source => CANNOT be labeled Confirmed.
 * - Downgrades invalid Confirmed items to Unclear (or Missing if no quote & empty signal).
 * - Preserves exact original quote slice + character offsets for UI highlight.
 */
export function enforceQuoteLock(
  rawItems: Array<{
    id: string;
    category: ItemCategory;
    title: string;
    status: 'confirmed' | 'unclear' | 'missing';
    summary: string;
    quote: string;
    reason?: string;
    quoteSource?: 'original' | 'reply';
  }>,
  originalText: string,
  replyText?: string
): {
  items: BriefItem[];
  stats: { totalChecked: number; verifiedQuotes: number; downgradedCount: number };
} {
  let totalChecked = 0;
  let verifiedQuotes = 0;
  let downgradedCount = 0;

  const items: BriefItem[] = rawItems.map((raw, idx) => {
    const safeId = raw.id || `item-${idx + 1}`;
    const trimmedQuote = (raw.quote ?? '').trim();

    if (raw.status === 'missing') {
      return {
        id: safeId,
        category: raw.category,
        title: raw.title,
        status: 'missing',
        summary: raw.summary?.trim() || 'To be confirmed',
        quote: '',
        quoteVerified: false,
        quoteStart: null,
        quoteEnd: null,
        quoteSource: raw.quoteSource ?? 'original',
        quoteLockDowngraded: false,
        reason: raw.reason?.trim() || 'Not mentioned in the request.',
        userEdited: false,
        originalProposal: {
          status: 'missing',
          summary: raw.summary?.trim() || 'To be confirmed',
          quote: '',
        },
      };
    }

    totalChecked++;
    // Try preferred source first, then alternate source if replyText exists
    const preferred: 'original' | 'reply' = raw.quoteSource ?? 'original';
    let match: QuoteMatch = { found: false, exactQuote: '', start: null, end: null };
    let matchedSource: 'original' | 'reply' = preferred;

    if (preferred === 'reply' && replyText) {
      match = findExactQuote(replyText, trimmedQuote);
      if (!match.found) {
        const alt = findExactQuote(originalText, trimmedQuote);
        if (alt.found) {
          match = alt;
          matchedSource = 'original';
        }
      }
    } else {
      match = findExactQuote(originalText, trimmedQuote);
      if (!match.found && replyText) {
        const alt = findExactQuote(replyText, trimmedQuote);
        if (alt.found) {
          match = alt;
          matchedSource = 'reply';
        }
      }
    }

    if (match.found) {
      verifiedQuotes++;
      return {
        id: safeId,
        category: raw.category,
        title: raw.title,
        status: raw.status,
        summary: raw.summary.trim(),
        quote: match.exactQuote,
        quoteVerified: true,
        quoteStart: match.start,
        quoteEnd: match.end,
        quoteSource: matchedSource,
        quoteLockDowngraded: false,
        reason: raw.reason?.trim() || '',
        userEdited: false,
        originalProposal: {
          status: raw.status,
          summary: raw.summary.trim(),
          quote: match.exactQuote,
        },
      };
    }

    // Quote Lock failed! Downgrade Confirmed -> Unclear (or Missing if quote was completely empty)
    if (raw.status === 'confirmed') {
      downgradedCount++;
      const nextStatus = trimmedQuote.length > 0 ? 'unclear' : 'missing';
      const nextSummary =
        nextStatus === 'missing' ? 'To be confirmed' : raw.summary.trim();
      return {
        id: safeId,
        category: raw.category,
        title: raw.title,
        status: nextStatus,
        summary: nextSummary,
        quote: '',
        quoteVerified: false,
        quoteStart: null,
        quoteEnd: null,
        quoteSource: matchedSource,
        quoteLockDowngraded: true,
        quoteLockReason:
          trimmedQuote.length > 0
            ? `Quote Lock downgraded this from Confirmed to ${nextStatus === 'unclear' ? 'Unclear' : 'Missing'}: "${trimmedQuote}" did not match the request word for word.`
            : 'Quote Lock downgraded this from Confirmed to Missing: no exact source quote was provided.',
        reason: raw.reason?.trim() || 'Needs verification against the client message.',
        userEdited: false,
        originalProposal: {
          status: nextStatus,
          summary: nextSummary,
          quote: '',
        },
      };
    }

    // Unclear with no exact quote stays Unclear with explicit unverified note
    return {
      id: safeId,
      category: raw.category,
      title: raw.title,
      status: 'unclear',
      summary: raw.summary.trim(),
      quote: '',
      quoteVerified: false,
      quoteStart: null,
      quoteEnd: null,
      quoteSource: matchedSource,
      quoteLockDowngraded: trimmedQuote.length > 0,
      quoteLockReason:
        trimmedQuote.length > 0
          ? `Suggested quote "${trimmedQuote}" did not match word for word and was removed.`
          : undefined,
      reason: raw.reason?.trim() || 'Requires clarification from the client.',
      userEdited: false,
      originalProposal: {
        status: 'unclear',
        summary: raw.summary.trim(),
        quote: '',
      },
    };
  });

  return {
    items,
    stats: { totalChecked, verifiedQuotes, downgradedCount },
  };
}

/**
 * Verifies a single Quote Lock match inside reply or original text (used by Reply Diff).
 */
export function verifyDiffEntries(
  rawChanges: Array<{
    id: string;
    kind: DiffEntry['kind'];
    category: ItemCategory;
    title: string;
    previousStatus: 'confirmed' | 'unclear' | 'missing' | null;
    newStatus: 'confirmed' | 'unclear' | 'missing';
    previousSummary?: string;
    newSummary: string;
    quote: string;
    quoteSource?: 'original' | 'reply';
    note?: string;
  }>,
  originalText: string,
  replyText: string
): {
  changes: DiffEntry[];
  stats: { totalChecked: number; verifiedQuotes: number; downgradedCount: number };
} {
  let totalChecked = 0;
  let verifiedQuotes = 0;
  let downgradedCount = 0;

  const changes: DiffEntry[] = rawChanges.map((raw, idx) => {
    const id = raw.id || `diff-${idx + 1}`;
    if (raw.kind === 'still_open' || raw.newStatus === 'missing') {
      return {
        id,
        kind: raw.kind,
        category: raw.category,
        title: raw.title,
        previousStatus: raw.previousStatus,
        newStatus: raw.newStatus,
        previousSummary: raw.previousSummary,
        newSummary: raw.newSummary,
        quote: '',
        quoteSource: 'reply',
        quoteVerified: false,
        quoteStart: null,
        quoteEnd: null,
        quoteLockDowngraded: false,
        note: raw.note ?? '',
      };
    }

    totalChecked++;
    const replyMatch = findExactQuote(replyText, raw.quote);
    if (replyMatch.found) {
      verifiedQuotes++;
      return {
        id,
        kind: raw.kind,
        category: raw.category,
        title: raw.title,
        previousStatus: raw.previousStatus,
        newStatus: raw.newStatus,
        previousSummary: raw.previousSummary,
        newSummary: raw.newSummary,
        quote: replyMatch.exactQuote,
        quoteSource: 'reply',
        quoteVerified: true,
        quoteStart: replyMatch.start,
        quoteEnd: replyMatch.end,
        quoteLockDowngraded: false,
        note: raw.note ?? '',
      };
    }

    const origMatch = findExactQuote(originalText, raw.quote);
    if (origMatch.found) {
      verifiedQuotes++;
      return {
        id,
        kind: raw.kind,
        category: raw.category,
        title: raw.title,
        previousStatus: raw.previousStatus,
        newStatus: raw.newStatus,
        previousSummary: raw.previousSummary,
        newSummary: raw.newSummary,
        quote: origMatch.exactQuote,
        quoteSource: 'original',
        quoteVerified: true,
        quoteStart: origMatch.start,
        quoteEnd: origMatch.end,
        quoteLockDowngraded: false,
        note: raw.note ?? '',
      };
    }

    const downgraded = raw.newStatus === 'confirmed';
    if (downgraded) downgradedCount++;
    return {
      id,
      kind: raw.kind === 'resolved' ? 'clarified' : raw.kind,
      category: raw.category,
      title: raw.title,
      previousStatus: raw.previousStatus,
      newStatus: downgraded ? 'unclear' : raw.newStatus,
      previousSummary: raw.previousSummary,
      newSummary: raw.newSummary,
      quote: '',
      quoteSource: 'reply',
      quoteVerified: false,
      quoteStart: null,
      quoteEnd: null,
      quoteLockDowngraded: downgraded,
      note: downgraded
        ? 'Quote Lock downgraded this update to Unclear because no exact quote matched the client reply.'
        : raw.note ?? '',
    };
  });

  return {
    changes,
    stats: { totalChecked, verifiedQuotes, downgradedCount },
  };
}

/**
 * Deterministic rules-only analysis engine.
 * Used explicitly when the user selects "Rules-only check" or falls back after an AI error.
 */
export function runRulesOnlyAnalysis(requestText: string): AnalyzeResponse {
  const injectionWarning = detectPossibleInjection(requestText);
  const vagueFlags = scanVagueTerms(requestText, 'original');
  const lower = requestText.toLowerCase();

  const rawItems: Array<{
    id: string;
    category: ItemCategory;
    title: string;
    status: 'confirmed' | 'unclear' | 'missing';
    summary: string;
    quote: string;
    reason: string;
  }> = [];

  // 1. Deliverables
  const delivMatch = requestText.match(
    /\b(website|web\s?app|landing\s?page|mobile\s?app|booking\s?app|e-?commerce\s?store|online\s?store|store|redesign|portfolio|dashboard|logo|brand\s?identity|app|site)\b/i
  );
  if (delivMatch) {
    rawItems.push({
      id: 'rule-deliverable',
      category: 'Deliverables',
      title: 'Primary deliverable',
      status: 'confirmed',
      summary: `Build or deliver a ${delivMatch[0].toLowerCase()}.`,
      quote: delivMatch[0],
      reason: 'Explicit deliverable named in the client message.',
    });
  } else {
    rawItems.push({
      id: 'rule-deliverable',
      category: 'Deliverables',
      title: 'Primary deliverable',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
      reason: 'No specific deliverable (website, app, landing page, etc.) was explicitly named.',
    });
  }

  // 2. Pages & Scope
  const pagesMatch = requestText.match(
    /\b(\d+\s*(?:-\s*\d+\s*)?(?:pages?|screens?|sections?|views?)|home(?:\s*page)?|about|contact|pricing|faq|checkout|cart|catalog)\b/i
  );
  if (pagesMatch) {
    rawItems.push({
      id: 'rule-pages',
      category: 'Pages & Scope',
      title: 'Pages or screens',
      status: /\d+\s*(?:pages?|screens?)/i.test(pagesMatch[0]) ? 'confirmed' : 'unclear',
      summary: `Client mentions "${pagesMatch[0]}", full page inventory still needs confirmation.`,
      quote: pagesMatch[0],
      reason: 'Partial scope mentioned; confirm complete page list before quoting.',
    });
  } else {
    rawItems.push({
      id: 'rule-pages',
      category: 'Pages & Scope',
      title: 'Pages or screens',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
      reason: 'Number and list of pages or screens were not specified.',
    });
  }

  // 3. Visual direction / style (often tied to vague terms)
  const styleFlag = vagueFlags.find((f) =>
    ['modern', 'clean', 'sleek', 'professional', 'simple', 'polished'].includes(f.term.toLowerCase())
  );
  if (styleFlag) {
    rawItems.push({
      id: 'rule-style',
      category: 'Features',
      title: 'Design direction',
      status: 'unclear',
      summary: `Client requested a "${styleFlag.term}" feel without concrete references.`,
      quote: styleFlag.term,
      reason: styleFlag.why,
    });
  }

  // 4. Key Features / Integrations & Payments
  const paymentMatch = requestText.match(
    /\b(online\s+payments?|payments?|stripe|paypal|checkout|subscriptions?|booking|calendar|login|auth(?:entication)?|cms|blog|email\s+notifications?|sms|chat|search|admin\s+panel|dashboard|analytics|seo)\b/i
  );
  if (paymentMatch) {
    rawItems.push({
      id: 'rule-integrations',
      category: 'Integrations & Payments',
      title: 'Integrations, payments & key features',
      status: 'unclear',
      summary: `Mentions "${paymentMatch[0]}"; exact provider, rules, and flow need confirmation.`,
      quote: paymentMatch[0],
      reason: 'High-impact feature mentioned without technical or business rules.',
    });
  } else {
    rawItems.push({
      id: 'rule-integrations',
      category: 'Integrations & Payments',
      title: 'Payments, logins & integrations',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
      reason: 'No mention of online payments, user accounts, booking, CMS, or third-party integrations.',
    });
  }

  // 5. Timeline / Deadline
  const exactDateMatch = requestText.match(
    /\b((?:by|before|on|launch(?:ing)?\s+(?:by|on)?)\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,\s*\d{4})?|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|in\s+\d+\s+(?:days?|weeks?|months?)|end\s+of\s+(?:the\s+)?(?:week|month|quarter|year))\b/i
  );
  const vagueTimeFlag = vagueFlags.find((f) =>
    ['quickly', 'asap', 'soon', 'urgent', 'fast'].includes(f.term.toLowerCase())
  );
  if (exactDateMatch) {
    rawItems.push({
      id: 'rule-timeline',
      category: 'Timeline',
      title: 'Target deadline',
      status: 'confirmed',
      summary: `Target timeframe stated: ${exactDateMatch[0]}.`,
      quote: exactDateMatch[0],
      reason: 'Concrete timeframe detected in the request.',
    });
  } else if (vagueTimeFlag) {
    rawItems.push({
      id: 'rule-timeline',
      category: 'Timeline',
      title: 'Target deadline',
      status: 'unclear',
      summary: `Urgency signaled ("${vagueTimeFlag.term}"), but no exact launch date is set.`,
      quote: vagueTimeFlag.term,
      reason: vagueTimeFlag.why,
    });
  } else {
    rawItems.push({
      id: 'rule-timeline',
      category: 'Timeline',
      title: 'Target deadline',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
      reason: 'No delivery date or milestone schedule was stated.',
    });
  }

  // 6. Budget
  const budgetMatch = requestText.match(
    /(?:budget(?:\s+is|\s+of|\s*:)?\s*)?(?:[$£€₹]\s?\d[\d,]*(?:\s?[kK])?(?:\s*[-–to]+\s*[$£€₹]?\s?\d[\d,]*(?:\s?[kK])?)?|\b\d[\d,]*\s*(?:usd|eur|gbp|inr)\b)/i
  );
  const vagueBudgetFlag = vagueFlags.find((f) =>
    ['affordable', 'cheap', 'budget-friendly'].includes(f.term.toLowerCase())
  );
  if (budgetMatch) {
    rawItems.push({
      id: 'rule-budget',
      category: 'Budget',
      title: 'Budget range',
      status: 'confirmed',
      summary: `Budget figure stated: ${budgetMatch[0].trim()}.`,
      quote: budgetMatch[0].trim(),
      reason: 'Explicit budget number found in the request.',
    });
  } else if (vagueBudgetFlag) {
    rawItems.push({
      id: 'rule-budget',
      category: 'Budget',
      title: 'Budget range',
      status: 'unclear',
      summary: `Client wrote "${vagueBudgetFlag.term}" with no dollar/currency range.`,
      quote: vagueBudgetFlag.term,
      reason: vagueBudgetFlag.why,
    });
  } else {
    rawItems.push({
      id: 'rule-budget',
      category: 'Budget',
      title: 'Budget range',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
      reason: 'No budget ceiling or pricing range was shared.',
    });
  }

  // 7. Content & Owners
  const contentMatch = requestText.match(
    /\b(i will provide|we will provide|we have (?:all )?(?:copy|photos|images|logo|brand)|need copywriting|write the copy|photos ready|content ready|approv(?:e|al)\s+by)\b/i
  );
  if (contentMatch) {
    rawItems.push({
      id: 'rule-content',
      category: 'Content & Owners',
      title: 'Content & asset ownership',
      status: 'confirmed',
      summary: `Content responsibility mentioned: "${contentMatch[0]}".`,
      quote: contentMatch[0],
      reason: 'States who owns copy, assets, or approvals.',
    });
  } else {
    rawItems.push({
      id: 'rule-content',
      category: 'Content & Owners',
      title: 'Content & asset ownership',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
      reason: 'Unclear who supplies final copy, photography, logo, and signs off on drafts.',
    });
  }

  // 8. Target Audience
  const audienceMatch = requestText.match(
    /\b(for\s+(?:local|small|busy|b2b|b2c|young|enterprise|medical|dental|fitness|restaurant|cafe|real estate|clinic|salon|students?|parents?|founders?|teams?|customers?|clients?)[a-z\s]{0,30})/i
  );
  if (audienceMatch) {
    rawItems.push({
      id: 'rule-audience',
      category: 'Target Audience',
      title: 'Target audience',
      status: 'confirmed',
      summary: audienceMatch[0].trim(),
      quote: audienceMatch[0].trim(),
      reason: 'Audience or customer segment referenced in the text.',
    });
  } else {
    rawItems.push({
      id: 'rule-audience',
      category: 'Target Audience',
      title: 'Target audience',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
      reason: 'No target customer or primary user group is defined.',
    });
  }

  // 9. Definition of Done
  const doneMatch = requestText.match(
    /\b(definition of done|launch(?:ed)?\s+on|deploy(?:ed)?\s+to|hand\s?over|source\s+code|figma|ready\s+when|success\s+means|live\s+on\s+our\s+domain)\b/i
  );
  if (doneMatch) {
    rawItems.push({
      id: 'rule-done',
      category: 'Definition of Done',
      title: 'Definition of done',
      status: 'unclear',
      summary: `Mentions handover/launch signal ("${doneMatch[0]}"), confirm final acceptance criteria.`,
      quote: doneMatch[0],
      reason: 'Confirm exact sign-off checks before final invoice.',
    });
  } else {
    rawItems.push({
      id: 'rule-done',
      category: 'Definition of Done',
      title: 'Definition of done',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
      reason: 'No acceptance criteria, revision limit, or hosting handover defined.',
    });
  }

  const { items, stats } = enforceQuoteLock(rawItems, requestText);

  // Build prioritized questions (blockers first)
  const questions: ClientQuestion[] = [];
  const missingPages = items.find((i) => i.id === 'rule-pages' && i.status !== 'confirmed');
  if (missingPages) {
    questions.push({
      id: 'q-pages',
      priority: 'blocker',
      category: 'Pages & Scope',
      question: 'Which exact pages or screens do you need in the first version?',
      whyItMatters: 'Prevents surprise pages or features once design and build start.',
      included: true,
      userEdited: false,
      relatedItemId: missingPages.id,
    });
  }

  const missingInteg = items.find((i) => i.id === 'rule-integrations' && i.status !== 'confirmed');
  if (missingInteg) {
    questions.push({
      id: 'q-integrations',
      priority: 'blocker',
      category: 'Integrations & Payments',
      question: lower.includes('payment')
        ? 'Which payment provider (such as Stripe or PayPal) and checkout flow do you need?'
        : 'Do you need online payments, customer logins, bookings, a CMS, or any third-party tools?',
      whyItMatters: 'Unstated payments or logins are the #1 cause of mid-project disputes.',
      included: true,
      userEdited: false,
      relatedItemId: missingInteg.id,
    });
  }

  const timelineItem = items.find((i) => i.id === 'rule-timeline' && i.status !== 'confirmed');
  if (timelineItem) {
    questions.push({
      id: 'q-timeline',
      priority: 'blocker',
      category: 'Timeline',
      question: 'What exact launch date are you targeting, and is there a fixed event driving it?',
      whyItMatters: 'Turns "quickly" or "ASAP" into a realistic schedule with review buffers.',
      included: true,
      userEdited: false,
      relatedItemId: timelineItem.id,
    });
  }

  const budgetItem = items.find((i) => i.id === 'rule-budget' && i.status !== 'confirmed');
  if (budgetItem) {
    questions.push({
      id: 'q-budget',
      priority: 'blocker',
      category: 'Budget',
      question: 'What budget range do you have in mind for this project?',
      whyItMatters: 'Ensures proposed solutions match your investment before detailed quoting.',
      included: true,
      userEdited: false,
      relatedItemId: budgetItem.id,
    });
  }

  const contentItem = items.find((i) => i.id === 'rule-content' && i.status !== 'confirmed');
  if (contentItem) {
    questions.push({
      id: 'q-content',
      priority: 'important',
      category: 'Content & Owners',
      question: 'Who will supply the final text, photos, and logo—and who has final approval?',
      whyItMatters: 'Content delays are the most common reason launches slip.',
      included: true,
      userEdited: false,
      relatedItemId: contentItem.id,
    });
  }

  const styleItem = items.find((i) => i.id === 'rule-style');
  if (styleItem) {
    questions.push({
      id: 'q-style',
      priority: 'important',
      category: 'Design Direction',
      question: 'Could you share 2–3 example websites or brands whose look feels closest to what you want?',
      whyItMatters: 'Replaces subjective words like "modern" or "clean" with shared visual references.',
      included: true,
      userEdited: false,
      relatedItemId: styleItem.id,
    });
  }

  const doneItem = items.find((i) => i.id === 'rule-done' && i.status !== 'confirmed');
  if (doneItem) {
    questions.push({
      id: 'q-done',
      priority: 'important',
      category: 'Definition of Done',
      question: 'What counts as finished and ready to launch (domain setup, mobile check, revision rounds)?',
      whyItMatters: 'Creates a clear finish line for handover and final payment.',
      included: true,
      userEdited: false,
      relatedItemId: doneItem.id,
    });
  }

  const audienceItem = items.find((i) => i.id === 'rule-audience' && i.status !== 'confirmed');
  if (audienceItem) {
    questions.push({
      id: 'q-audience',
      priority: 'helpful',
      category: 'Target Audience',
      question: 'Who is your main audience, and what is the single action you want them to take?',
      whyItMatters: 'Guides layout priority and clear calls to action.',
      included: true,
      userEdited: false,
      relatedItemId: audienceItem.id,
    });
  }

  const checklist: DeliverableCheck[] = [
    {
      id: 'chk-1',
      label: delivMatch ? `Confirm scope for ${delivMatch[0].toLowerCase()}` : 'Confirm primary deliverable',
      status: delivMatch ? 'confirmed' : 'missing',
      done: false,
      owner: 'Builder + Client',
      userEdited: false,
    },
    {
      id: 'chk-2',
      label: 'Lock final page / screen list',
      status: missingPages ? missingPages.status : 'confirmed',
      done: false,
      owner: 'Client',
      userEdited: false,
    },
    {
      id: 'chk-3',
      label: 'Confirm payments, logins, and third-party tools',
      status: missingInteg ? missingInteg.status : 'confirmed',
      done: false,
      owner: 'Client',
      userEdited: false,
    },
    {
      id: 'chk-4',
      label: 'Collect final copy, images, and brand assets',
      status: contentItem ? contentItem.status : 'confirmed',
      done: false,
      owner: 'To be confirmed',
      userEdited: false,
    },
    {
      id: 'chk-5',
      label: 'Agree on launch date, budget, and definition of done',
      status: timelineItem || budgetItem || doneItem ? 'missing' : 'confirmed',
      done: false,
      owner: 'Builder + Client',
      userEdited: false,
    },
  ];

  const confirmedCount = items.filter((i) => i.status === 'confirmed').length;
  const unclearCount = items.filter((i) => i.status === 'unclear').length;
  const missingCount = items.filter((i) => i.status === 'missing').length;

  return {
    engine: 'rules',
    projectTitle: delivMatch
      ? `${delivMatch[0].charAt(0).toUpperCase()}${delivMatch[0].slice(1)} Request Brief`
      : 'Client Request Brief',
    executiveSummary: `Rules-only scan found ${confirmedCount} confirmed, ${unclearCount} unclear, and ${missingCount} missing decision${missingCount === 1 ? '' : 's'}, plus ${vagueFlags.length} vague term${vagueFlags.length === 1 ? '' : 's'} to clarify before work starts.`,
    items,
    vagueFlags,
    questions,
    checklist,
    quoteLockStats: stats,
    injectionWarning,
  };
}

/**
 * Deterministic rules-only Reply Diff engine.
 * Compares the client's follow-up reply against current brief items.
 */
export function runRulesOnlyDiff(
  originalText: string,
  replyText: string,
  currentItems: BriefItem[]
): DiffResponse {
  const replyVague = scanVagueTerms(replyText, 'reply');
  const rawChanges: Array<{
    id: string;
    kind: DiffEntry['kind'];
    category: ItemCategory;
    title: string;
    previousStatus: 'confirmed' | 'unclear' | 'missing' | null;
    newStatus: 'confirmed' | 'unclear' | 'missing';
    previousSummary?: string;
    newSummary: string;
    quote: string;
    quoteSource: 'original' | 'reply';
    note: string;
  }> = [];

  const updatedMap = new Map<string, BriefItem>();
  for (const item of currentItems) {
    updatedMap.set(item.id, { ...item });
  }

  const patterns: Array<{
    category: ItemCategory;
    regex: RegExp;
    label: string;
    newScopeTitle: string;
    checkNewScope?: boolean;
  }> = [
    {
      category: 'Pages & Scope',
      regex: /\b(\d+\s*(?:pages?|screens?|sections?)[^.!?\n]{0,60}|(?:home|about|menu|services|pricing|contact|gallery|faq|shop|blog)(?:,\s*(?:and\s+)?(?:home|about|menu|services|pricing|contact|gallery|faq|shop|blog))+)/i,
      label: 'Pages & screens specified in reply.',
      newScopeTitle: 'Additional pages specified',
    },
    {
      category: 'Timeline',
      regex: /\b((?:by|before|launch(?:ing)?\s+(?:by|on)?)\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:,\s*\d{4})?|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|in\s+\d+\s+(?:days?|weeks?|months?)|end\s+of\s+(?:the\s+)?(?:week|month|next\s+month))/i,
      label: 'Target deadline confirmed in reply.',
      newScopeTitle: 'Target deadline',
    },
    {
      category: 'Budget',
      regex: /([$£€₹]\s?\d[\d,]*(?:\s?[kK])?(?:\s*[-–to]+\s*[$£€₹]?\s?\d[\d,]*(?:\s?[kK])?)?|\b\d[\d,]*\s*(?:usd|eur|gbp|inr)\b)/i,
      label: 'Budget range shared in reply.',
      newScopeTitle: 'Budget range',
    },
    {
      category: 'Integrations & Payments',
      regex: /\b((?:online\s+)?payments?(?:\s+with\s+(?:stripe|paypal|razorpay|square))?|stripe|paypal|razorpay|online\s+booking|checkout|subscriptions?|login|accounts?|whatsapp|cms)/i,
      label: 'Payment or integration requirement added/clarified in reply.',
      newScopeTitle: 'New payment or integration requirement',
      checkNewScope: true,
    },
    {
      category: 'Content & Owners',
      regex: /\b((?:i|we|our\s+team|my\s+assistant|sara|alex|[A-Z][a-z]+)\s+(?:will\s+)?(?:send|provide|share|handle|supply|write|approve)[^.!?\n]{0,55})/i,
      label: 'Content ownership or approval contact stated.',
      newScopeTitle: 'Content & approval owner',
    },
    {
      category: 'Definition of Done',
      regex: /\b((?:done|finished|complete|launch)\s+(?:when|means|once)[^.!?\n]{0,70}|\d+\s*(?:rounds?|revisions?)[^.!?\n]{0,40})/i,
      label: 'Completion or revision expectation clarified.',
      newScopeTitle: 'Definition of done',
    },
  ];

  let idx = 1;
  for (const p of patterns) {
    const match = replyText.match(p.regex);
    if (!match) continue;
    const exact = match[0].trim();
    const existing = currentItems.find((i) => i.category === p.category);
    if (existing) {
      const wasMissingOrUnclear = existing.status !== 'confirmed';
      const origHadTerm = p.checkNewScope && existing.quote && originalText.toLowerCase().includes(exact.toLowerCase());
      const kind: DiffEntry['kind'] =
        p.checkNewScope && !origHadTerm && existing.status === 'missing'
          ? 'new_scope'
          : wasMissingOrUnclear
          ? 'resolved'
          : 'changed';

      rawChanges.push({
        id: `diff-rule-${idx++}`,
        kind,
        category: p.category,
        title: existing.title,
        previousStatus: existing.status,
        newStatus: 'confirmed',
        previousSummary: existing.summary,
        newSummary: `${p.label} Client wrote: "${exact}".`,
        quote: exact,
        quoteSource: 'reply',
        note:
          kind === 'new_scope'
            ? 'Scope addition spotted in the client reply—check impact on quote and timeline.'
            : 'Updated from the client follow-up reply.',
      });
    } else {
      rawChanges.push({
        id: `diff-rule-${idx++}`,
        kind: 'new_scope',
        category: p.category,
        title: p.newScopeTitle,
        previousStatus: null,
        newStatus: 'confirmed',
        newSummary: `Introduced in client reply: "${exact}".`,
        quote: exact,
        quoteSource: 'reply',
        note: 'New requirement not present in the original request.',
      });
    }
  }

  // Flag still-open missing items
  for (const item of currentItems) {
    const touched = rawChanges.some((c) => c.category === item.category && c.title === item.title);
    if (!touched && item.status === 'missing') {
      rawChanges.push({
        id: `diff-open-${idx++}`,
        kind: 'still_open',
        category: item.category,
        title: item.title,
        previousStatus: item.status,
        newStatus: 'missing',
        previousSummary: item.summary,
        newSummary: 'Still to be confirmed — not answered in this reply.',
        quote: '',
        quoteSource: 'reply',
        note: 'Follow up with this question before starting work.',
      });
    }
  }

  const { changes, stats } = verifyDiffEntries(rawChanges, originalText, replyText);

  // Merge verified updates into updatedItems list
  for (const ch of changes) {
    if (ch.kind === 'still_open') continue;
    const target = [...updatedMap.values()].find((i) => i.category === ch.category);
    if (target) {
      updatedMap.set(target.id, {
        ...target,
        status: ch.newStatus,
        summary: ch.newSummary,
        quote: ch.quote,
        quoteSource: ch.quoteSource,
        quoteVerified: ch.quoteVerified,
        quoteStart: ch.quoteStart,
        quoteEnd: ch.quoteEnd,
        quoteLockDowngraded: ch.quoteLockDowngraded,
        userEdited: false,
      });
    } else {
      const newId = `item-reply-${ch.id}`;
      updatedMap.set(newId, {
        id: newId,
        category: ch.category,
        title: ch.title,
        status: ch.newStatus,
        summary: ch.newSummary,
        quote: ch.quote,
        quoteSource: ch.quoteSource,
        quoteVerified: ch.quoteVerified,
        quoteStart: ch.quoteStart,
        quoteEnd: ch.quoteEnd,
        quoteLockDowngraded: ch.quoteLockDowngraded,
        reason: 'Added from client reply.',
        userEdited: false,
      });
    }
  }

  const remainingOpen = changes.filter((c) => c.kind === 'still_open');
  const remainingQuestions: ClientQuestion[] = remainingOpen.map((c, i) => ({
    id: `rem-q-${i + 1}`,
    priority: ['Pages & Scope', 'Timeline', 'Budget', 'Integrations & Payments'].includes(c.category)
      ? 'blocker'
      : 'important',
    category: c.category,
    question: `Could you confirm ${c.title.toLowerCase()}? It wasn't covered in your latest reply.`,
    whyItMatters: 'Prevents guesswork before locking the final quote.',
    included: true,
    userEdited: false,
  }));

  const resolvedCount = changes.filter((c) => c.kind === 'resolved').length;
  const newScopeCount = changes.filter((c) => c.kind === 'new_scope').length;

  return {
    engine: 'rules',
    summary: `Rules-only comparison found ${resolvedCount} resolved item${resolvedCount === 1 ? '' : 's'}, ${newScopeCount} new scope addition${newScopeCount === 1 ? '' : 's'}, and ${remainingOpen.length} still-open decision${remainingOpen.length === 1 ? '' : 's'}.`,
    changes,
    updatedItems: [...updatedMap.values()],
    remainingQuestions,
    newVagueFlags: replyVague,
    quoteLockStats: stats,
  };
}
