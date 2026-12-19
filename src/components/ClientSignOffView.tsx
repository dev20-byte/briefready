import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Printer } from 'lucide-react';
import type { BriefItem, ClientQuestion, ContradictionFlag } from '../shared/types.ts';

interface ClientSignOffViewProps {
  projectTitle: string;
  executiveSummary: string;
  items: BriefItem[];
  questions: ClientQuestion[];
  contradictions: ContradictionFlag[];
  onSendToDiff: (replyText: string) => void;
}

export function ClientSignOffView({
  projectTitle,
  executiveSummary,
  items,
  questions,
  contradictions,
  onSendToDiff,
}: ClientSignOffViewProps) {
  const [responderName, setResponderName] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const includedQuestions = useMemo(
    () => questions.filter((q) => q.included),
    [questions]
  );

  const confirmedItems = useMemo(
    () => items.filter((i) => i.status === 'confirmed'),
    [items]
  );

  const openItems = useMemo(
    () => items.filter((i) => i.status !== 'confirmed'),
    [items]
  );

  const answeredCount = useMemo(
    () => includedQuestions.filter((q) => (answers[q.id] ?? '').trim().length > 0).length,
    [includedQuestions, answers]
  );

  const formattedReply = useMemo(() => {
    const lines: string[] = [];
    const who = responderName.trim();
    if (who) {
      lines.push(`Reply from ${who} for "${projectTitle}":`);
    } else {
      lines.push(`Client answers for "${projectTitle}":`);
    }
    lines.push('');
    let count = 0;
    for (const q of includedQuestions) {
      const a = (answers[q.id] ?? '').trim();
      if (!a) continue;
      count++;
      lines.push(`${count}. ${q.question}`);
      lines.push(`Answer: ${a}`);
      lines.push('');
    }
    return count > 0 ? lines.join('\n').trim() : '';
  }, [includedQuestions, answers, projectTitle, responderName]);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center space-y-3">
        <h2 className="font-display text-2xl font-semibold text-[#0F1B2D]">
          Client sign-off sheet
        </h2>
        <p className="text-[15px] text-slate-600">
          Analyze a client request in the Review workspace first. BriefReady will generate a clean printable Q&A approval sheet here whose answers feed directly back into Reply Diff.
        </p>
      </div>
    );
  }

  async function handleCopyReply() {
    if (!formattedReply) return;
    try {
      await navigator.clipboard.writeText(formattedReply);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="space-y-6">
      <div className="no-print rounded-xl bg-gradient-to-r from-[#0B1730] via-[#13254B] to-[#1E3A8A] px-6 py-5 text-white flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="font-display text-[26px] font-bold tracking-tight text-white">
            Client sign-off Q&A
          </h1>
          <p className="text-[14px] text-[#CBD5E1]">
            Print or save as PDF for client review, or fill in answers below and send them straight to Reply Diff for Quote Lock verification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Print / Save PDF
          </button>
          <button
            type="button"
            disabled={!formattedReply}
            onClick={() => void handleCopyReply()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-white/20 disabled:opacity-40 transition-colors cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy answers'}
          </button>
          <button
            type="button"
            disabled={!formattedReply}
            onClick={() => onSendToDiff(formattedReply)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#059669] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#047857] disabled:opacity-40 transition-colors cursor-pointer"
          >
            Send to Reply Diff
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Printable Sign-Off Sheet */}
      <article className="print-sheet mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-8 sm:p-10 space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[#1E3A8A]">
              BriefReady Scope Sign-Off
            </div>
            <h2 className="font-display text-[26px] font-bold tracking-tight text-[#0B1730]">
              {projectTitle}
            </h2>
            {executiveSummary && (
              <p className="text-[14px] leading-relaxed text-slate-600">{executiveSummary}</p>
            )}
          </div>

          <div className="text-[12px] text-slate-500 text-left sm:text-right tabular-nums shrink-0">
            <div>Prepared {new Date().toLocaleDateString()}</div>
            <div className="mt-0.5 font-medium text-[#0B1730]">
              {confirmedItems.length} confirmed · {openItems.length} open
            </div>
            <div className="mt-0.5">
              {answeredCount}/{includedQuestions.length} answered
            </div>
          </div>
        </div>

        {/* Responder name */}
        <div className="no-print max-w-sm space-y-1">
          <label htmlFor="signoff-responder" className="text-[12px] font-semibold text-slate-600">
            Client / approver name (optional)
          </label>
          <input
            id="signoff-responder"
            type="text"
            value={responderName}
            onChange={(e) => setResponderName(e.target.value)}
            placeholder="e.g. Elena (Studio Owner)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-[13px] text-[#0B1730] focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>

        {/* Confirmed Scope Summary */}
        <section className="space-y-3 print-break-avoid">
          <h3 className="font-display text-[17px] font-bold text-[#0B1730]">
            Confirmed so far (with exact quotes)
          </h3>
          {confirmedItems.length === 0 ? (
            <p className="text-[14px] text-slate-500 italic">
              No scope details have been confirmed with an exact quote yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 border-y border-slate-200">
              {confirmedItems.map((item) => (
                <div key={item.id} className="py-3 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                    <span className="font-semibold text-[#047857]">Confirmed</span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500">{item.category}</span>
                    {item.quoteMessageRef && (
                      <>
                        <span className="text-slate-300">·</span>
                        <span className="text-slate-600">
                          {item.quoteMessageRef.sender}
                          {item.quoteMessageRef.timestamp ? ` (${item.quoteMessageRef.timestamp})` : ''}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-[14px] font-semibold text-[#0B1730]">{item.title}</div>
                  <div className="text-[13px] text-slate-700">{item.summary}</div>
                  {item.quote && (
                    <div className="text-[12.5px] italic text-slate-500">“{item.quote}”</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Contradictions to resolve */}
        {contradictions.length > 0 && (
          <section className="space-y-2.5 print-break-avoid">
            <h3 className="font-display text-[17px] font-bold text-[#991B1B]">
              Conflicts to resolve
            </h3>
            <div className="space-y-2">
              {contradictions.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#7F1D1D]"
                >
                  <div className="font-semibold">{c.title}</div>
                  <p className="mt-0.5 text-[#991B1B]">{c.detail}</p>
                  {(c.excerptA || c.excerptB) && (
                    <p className="mt-1 text-[12px]">
                      “{c.excerptA}” vs “{c.excerptB}”
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Open Questions Q&A */}
        <section className="space-y-4">
          <h3 className="font-display text-[17px] font-bold text-[#0B1730]">
            Questions needed to lock scope
          </h3>
          {includedQuestions.length === 0 ? (
            <p className="text-[14px] text-slate-500 italic">
              No open questions are selected. Include questions in the Review tab to add them here.
            </p>
          ) : (
            <div className="space-y-5">
              {includedQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="print-break-avoid space-y-2 border-b border-slate-200 pb-5 last:border-b-0"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                    <span className="font-semibold text-[#0B1730] tabular-nums">Q{idx + 1}</span>
                    <span className="text-slate-300">·</span>
                    <span
                      className={`font-semibold ${
                        q.priority === 'blocker'
                          ? 'text-[#991B1B]'
                          : q.priority === 'important'
                          ? 'text-[#B45309]'
                          : 'text-slate-600'
                      }`}
                    >
                      {q.priority === 'blocker'
                        ? 'Blocker'
                        : q.priority === 'important'
                        ? 'Important'
                        : 'Helpful'}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-500">{q.category}</span>
                  </div>
                  <div className="text-[15px] font-semibold text-[#0B1730] leading-snug">
                    {q.question}
                  </div>
                  {q.whyItMatters && (
                    <div className="text-[12.5px] text-slate-500">{q.whyItMatters}</div>
                  )}
                  <textarea
                    rows={2}
                    value={answers[q.id] ?? ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Write answer here..."
                    className="w-full rounded-md border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-[13.5px] text-[#0B1730] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none print:bg-white print:border-slate-400"
                    aria-label={`Answer to question ${idx + 1}`}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Signature line for print */}
        <div className="print-break-avoid grid grid-cols-1 sm:grid-cols-2 gap-8 border-t border-slate-200 pt-8 text-[12px] text-slate-500">
          <div className="space-y-6">
            <div className="border-b border-slate-300 pb-1 text-[#0B1730] font-medium min-h-[24px]">
              {responderName}
            </div>
            <div>Client / Approver Name & Signature</div>
          </div>
          <div className="space-y-6">
            <div className="border-b border-slate-300 pb-1 min-h-[24px]" />
            <div>Date Approved</div>
          </div>
        </div>
      </article>
    </div>
  );
}
