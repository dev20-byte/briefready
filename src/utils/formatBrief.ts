import type {
  BriefItem,
  ClientQuestion,
  ContradictionFlag,
  DeliverableCheck,
  VagueFlag,
} from '../shared/types.ts';

export interface ExportSections {
  summary: boolean;
  confirmed: boolean;
  unclear: boolean;
  missing: boolean;
  vagueTerms: boolean;
  checklist: boolean;
  questions: boolean;
}

export interface ExportPayload {
  projectTitle: string;
  executiveSummary: string;
  items: BriefItem[];
  vagueFlags: VagueFlag[];
  contradictions?: ContradictionFlag[];
  checklist: DeliverableCheck[];
  questions: ClientQuestion[];
  sections: ExportSections;
}

function formatMessageRef(item: BriefItem): string {
  if (!item.quoteMessageRef) return '';
  const { sender, timestamp, messageIndex } = item.quoteMessageRef;
  return ` (${sender}${timestamp ? `, ${timestamp}` : ''} · Msg #${messageIndex})`;
}

export function formatQuestionsMessage(questions: ClientQuestion[], projectTitle?: string): string {
  const included = questions.filter((q) => q.included);
  if (included.length === 0) {
    return 'No questions selected yet.';
  }

  const header = projectTitle
    ? `Hi — before I put together the final quote and timeline for ${projectTitle}, could you help confirm a few quick details?\n`
    : 'Hi — before we get started, could you help confirm a few quick details?\n';

  const blockers = included.filter((q) => q.priority === 'blocker');
  const others = included.filter((q) => q.priority !== 'blocker');

  const lines: string[] = [header];
  let num = 1;

  if (blockers.length > 0) {
    lines.push('Key items needed to lock scope:');
    for (const q of blockers) {
      lines.push(`${num++}. ${q.question}`);
    }
    lines.push('');
  }

  if (others.length > 0) {
    lines.push('Helpful to confirm as well:');
    for (const q of others) {
      lines.push(`${num++}. ${q.question}`);
    }
    lines.push('');
  }

  lines.push('Once these are confirmed, I will send back the locked brief, deliverables list, and schedule. Thanks!');
  return lines.join('\n').trim();
}

export function formatChecklistText(checklist: DeliverableCheck[], markdown = true): string {
  if (checklist.length === 0) return 'No checklist items yet.';
  return checklist
    .map((item) => {
      const box = markdown ? (item.done ? '- [x]' : '- [ ]') : item.done ? '[Done]' : '[ ]';
      const statusLabel = item.status === 'missing' ? ' (To be confirmed)' : item.status === 'unclear' ? ' (Needs clarification)' : '';
      const ownerPart = item.owner && item.owner !== 'To be confirmed' ? ` — Owner: ${item.owner}` : item.status !== 'confirmed' ? ' — Owner: To be confirmed' : '';
      return `${box} ${item.label}${statusLabel}${ownerPart}`;
    })
    .join('\n');
}

export function formatBriefMarkdown(data: ExportPayload): string {
  const {
    projectTitle,
    executiveSummary,
    items,
    vagueFlags,
    contradictions = [],
    checklist,
    questions,
    sections,
  } = data;
  const parts: string[] = [`# ${projectTitle || 'Project Brief'}`, ''];

  if (sections.summary) {
    parts.push(executiveSummary, '');
  }

  if (contradictions.length > 0) {
    parts.push('## Conflicts to Resolve');
    for (const c of contradictions) {
      parts.push(
        `- **${c.title}** — ${c.detail}${
          c.excerptA && c.excerptB ? ` ("${c.excerptA}" vs "${c.excerptB}")` : ''
        }`
      );
    }
    parts.push('');
  }

  const confirmed = items.filter((i) => i.status === 'confirmed');
  const unclear = items.filter((i) => i.status === 'unclear');
  const missing = items.filter((i) => i.status === 'missing');

  if (sections.confirmed) {
    parts.push('## Confirmed Scope');
    if (confirmed.length === 0) {
      parts.push('- None confirmed with an exact quote yet.');
    } else {
      for (const item of confirmed) {
        const edited = item.userEdited ? ' *(user edited)*' : '';
        const quote = item.quote ? ` — Quote: "${item.quote}"${formatMessageRef(item)}` : '';
        parts.push(`- **${item.category}: ${item.title}** — ${item.summary}${quote}${edited}`);
      }
    }
    parts.push('');
  }

  if (sections.unclear) {
    parts.push('## Needs Clarification');
    if (unclear.length === 0) {
      parts.push('- None flagged.');
    } else {
      for (const item of unclear) {
        const edited = item.userEdited ? ' *(user edited)*' : '';
        const quote = item.quote ? ` — Quote: "${item.quote}"${formatMessageRef(item)}` : '';
        parts.push(`- **${item.category}: ${item.title}** — ${item.summary}${quote}${edited}`);
      }
    }
    parts.push('');
  }

  if (sections.missing) {
    parts.push('## To Be Confirmed (Missing)');
    if (missing.length === 0) {
      parts.push('- All core decisions covered.');
    } else {
      for (const item of missing) {
        parts.push(`- **${item.category}: ${item.title}** — ${item.summary || 'To be confirmed'}`);
      }
    }
    parts.push('');
  }

  if (sections.vagueTerms && vagueFlags.length > 0) {
    parts.push('## Vague Terms to Define');
    const unique = new Map<string, VagueFlag>();
    for (const f of vagueFlags) {
      const key = f.term.toLowerCase();
      if (!unique.has(key)) unique.set(key, f);
    }
    for (const f of unique.values()) {
      parts.push(`- **"${f.term}"** — ${f.why}`);
    }
    parts.push('');
  }

  if (sections.checklist) {
    parts.push('## Deliverables Checklist');
    parts.push(formatChecklistText(checklist, true), '');
  }

  if (sections.questions) {
    parts.push('## Priority Questions for Client');
    const included = questions.filter((q) => q.included);
    if (included.length === 0) {
      parts.push('- No questions selected.');
    } else {
      included.forEach((q, idx) => {
        const priorityLabel = q.priority === 'blocker' ? 'Blocker' : q.priority === 'important' ? 'Important' : 'Helpful';
        parts.push(`${idx + 1}. **[${priorityLabel}]** ${q.question}`);
      });
    }
    parts.push('');
  }

  return parts.join('\n').trim();
}

export function formatBriefPlainText(data: ExportPayload): string {
  const {
    projectTitle,
    executiveSummary,
    items,
    vagueFlags,
    contradictions = [],
    checklist,
    questions,
    sections,
  } = data;
  const parts: string[] = [projectTitle || 'Project Brief', '='.repeat(Math.min((projectTitle || 'Project Brief').length, 48)), ''];

  if (sections.summary) {
    parts.push(executiveSummary, '');
  }

  if (contradictions.length > 0) {
    parts.push('CONFLICTS TO RESOLVE');
    for (const c of contradictions) {
      parts.push(`- ${c.title}: ${c.detail}`);
    }
    parts.push('');
  }

  const confirmed = items.filter((i) => i.status === 'confirmed');
  const unclear = items.filter((i) => i.status === 'unclear');
  const missing = items.filter((i) => i.status === 'missing');

  if (sections.confirmed) {
    parts.push('CONFIRMED SCOPE');
    if (confirmed.length === 0) {
      parts.push('- None confirmed yet.');
    } else {
      for (const item of confirmed) {
        const edited = item.userEdited ? ' (edited)' : '';
        const quote = item.quote ? ` [Source: "${item.quote}"${formatMessageRef(item)}]` : '';
        parts.push(`- ${item.title}: ${item.summary}${quote}${edited}`);
      }
    }
    parts.push('');
  }

  if (sections.unclear) {
    parts.push('NEEDS CLARIFICATION');
    if (unclear.length === 0) {
      parts.push('- None flagged.');
    } else {
      for (const item of unclear) {
        parts.push(`- ${item.title}: ${item.summary}`);
      }
    }
    parts.push('');
  }

  if (sections.missing) {
    parts.push('TO BE CONFIRMED');
    if (missing.length === 0) {
      parts.push('- All core decisions covered.');
    } else {
      for (const item of missing) {
        parts.push(`- ${item.title}: ${item.summary || 'To be confirmed'}`);
      }
    }
    parts.push('');
  }

  if (sections.vagueTerms && vagueFlags.length > 0) {
    parts.push('VAGUE TERMS TO DEFINE');
    const seen = new Set<string>();
    for (const f of vagueFlags) {
      const k = f.term.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      parts.push(`- "${f.term}": ${f.why}`);
    }
    parts.push('');
  }

  if (sections.checklist) {
    parts.push('DELIVERABLES CHECKLIST');
    parts.push(formatChecklistText(checklist, false), '');
  }

  if (sections.questions) {
    parts.push('CLIENT QUESTIONS');
    parts.push(formatQuestionsMessage(questions), '');
  }

  return parts.join('\n').trim();
}
