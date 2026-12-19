import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Loader2,
  Quote,
} from 'lucide-react';
import type { BriefItem, DiffEntry, DiffResponse } from '../shared/types.ts';

interface ReplyDiffViewProps {
  originalText: string;
  currentItems: BriefItem[];
  sampleReply?: string;
  replyText: string;
  diffResult: DiffResponse | null;
  onReplyTextChange: (val: string) => void;
  onRunDiff: (mode: 'ai' | 'rules') => Promise<void>;
  onApplyDiff: (result: DiffResponse) => void;
  isLoading: boolean;
  error: { message: string; canFallbackToRules?: boolean } | null;
  applied: boolean;
}

const KIND_META: Record<DiffEntry['kind'], { label: string; className: string }> = {
  resolved: { label: 'Resolved', className: 'text-[#047857]' },
  clarified: { label: 'Clarified', className: 'text-[#B45309]' },
  new_scope: { label: 'New scope', className: 'text-[#1D4ED8]' },
  changed: { label: 'Changed', className: 'text-[#4338CA]' },
  still_open: { label: 'Still open', className: 'text-[#991B1B]' },
};

const STATUS_LABEL = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
} as const;

export function ReplyDiffView({
  originalText,
  currentItems,
  sampleReply,
  replyText,
  diffResult,
  onReplyTextChange,
  onRunDiff,
  onApplyDiff,
  isLoading,
  error,
  applied,
}: ReplyDiffViewProps) {
  const [filter, setFilter] = useState<'all' | DiffEntry['kind']>('all');

  if (!originalText.trim() || currentItems.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center space-y-3">
        <h2 className="font-display text-2xl font-semibold text-[#0F1B2D]">
          Compare a client reply
        </h2>
        <p className="text-[15px] text-slate-600">
          Analyze an initial client request in the Review workspace first. Then paste the client’s follow-up reply here to see what moved from missing to confirmed, spot newly added scope, and keep unanswered blockers visible.
        </p>
      </div>
    );
  }

  const visibleChanges = (diffResult?.changes ?? []).filter((c) =>
    filter === 'all' ? true : c.kind === filter
  );

  const counts = {
    resolved: diffResult?.changes.filter((c) => c.kind === 'resolved').length ?? 0,
    new_scope: diffResult?.changes.filter((c) => c.kind === 'new_scope').length ?? 0,
    still_open: diffResult?.changes.filter((c) => c.kind === 'still_open').length ?? 0,
    clarified: diffResult?.changes.filter((c) => c.kind === 'clarified').length ?? 0,
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#0B1730] via-[#13254B] to-[#1E3A8A] px-6 py-5 text-white flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="font-display text-[26px] font-bold tracking-tight text-white">
            Client reply comparison
          </h1>
          <p className="text-[14px] text-[#CBD5E1]">
            Paste the client’s reply below. Every updated or newly added item is Quote-Lock checked word for word against the reply before it can be marked Confirmed.
          </p>
        </div>
        {sampleReply && (
          <button
            type="button"
            onClick={() => onReplyTextChange(sampleReply)}
            className="whitespace-nowrap shrink-0 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            Load sample reply
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Original context + reply input */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-[#BFDBFE] bg-white overflow-hidden">
            <div className="border-b border-[#BFDBFE] bg-[#EFF6FF] px-5 py-2.5 text-[12px] font-semibold text-[#1E3A8A]">
              Original request
            </div>
            <p className="p-5 whitespace-pre-wrap text-[13px] leading-relaxed text-slate-700 max-h-40 overflow-y-auto workbench-scroll">
              {originalText}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#F8FAFC] px-5 py-3">
              <label htmlFor="client-reply-input" className="text-[13px] font-semibold text-[#0B1730]">
                Client’s follow-up reply
              </label>
              <span className="text-[12px] text-slate-500 tabular-nums">
                {replyText.length.toLocaleString()} / 12,000
              </span>
            </div>
            <div className="p-5 space-y-3">
            <textarea
              id="client-reply-input"
              value={replyText}
              onChange={(e) => onReplyTextChange(e.target.value)}
              rows={8}
              maxLength={12000}
              placeholder="Paste the client's email or chat reply here (remove passwords or secrets first)..."
              className="w-full resize-y rounded-lg border border-slate-200 bg-[#F9FAFB] p-3.5 text-[14px] leading-relaxed text-[#0F1B2D] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={isLoading || replyText.trim().length < 3}
                onClick={() => onRunDiff('ai')}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-45 cursor-pointer"
              >
                {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                {isLoading ? 'Comparing...' : 'Compare reply'}
              </button>
              <button
                type="button"
                disabled={isLoading || replyText.trim().length < 3}
                onClick={() => onRunDiff('rules')}
                className="rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-[13px] font-medium text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE] disabled:opacity-45 cursor-pointer"
              >
                Rules-only check
              </button>
            </div>

            {error && (
              <div className="rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] p-3.5 text-[13px] text-[#991B1B] space-y-2">
                <p>{error.message}</p>
                {error.canFallbackToRules && (
                  <button
                    type="button"
                    onClick={() => onRunDiff('rules')}
                    className="rounded-md border border-[#991B1B]/30 bg-white px-3 py-1.5 text-[12px] font-medium text-[#991B1B] hover:bg-red-50"
                  >
                    Run rules-only comparison
                  </button>
                )}
              </div>
            )}
            </div>
          </div>
        </div>

        {/* Right: Diff results */}
        <div className="lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            {!diffResult ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-[15px] font-medium text-[#0F1B2D]">
                  No reply compared yet
                </p>
                <p className="text-[13px] text-slate-500 max-w-md mx-auto">
                  Paste the client’s answer on the left and click Compare reply. You’ll see resolved decisions, new scope additions (like surprise payment features), and items still open.
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-[12px] text-slate-500">
                      {diffResult.engine === 'ai' ? 'AI comparison with Quote Lock' : 'Rules-only comparison'}
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="tabular-nums">
                        {diffResult.quoteLockStats.verifiedQuotes} quote{diffResult.quoteLockStats.verifiedQuotes === 1 ? '' : 's'} verified
                      </span>
                    </div>
                    <p className="text-[14px] leading-relaxed text-[#0F1B2D]">{diffResult.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyDiff(diffResult)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-[13px] font-medium transition-colors ${
                      applied
                        ? 'bg-[#DCFCE7] text-[#14532D]'
                        : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                    }`}
                  >
                    {applied ? <Check className="h-4 w-4" /> : null}
                    {applied ? 'Applied to brief' : 'Apply changes to brief'}
                  </button>
                </div>

                {/* Filter tabs */}
                <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
                  {(
                    [
                      ['all', `All ${diffResult.changes.length}`],
                      ['resolved', `Resolved ${counts.resolved}`],
                      ['new_scope', `New scope ${counts.new_scope}`],
                      ['clarified', `Clarified ${counts.clarified}`],
                      ['still_open', `Still open ${counts.still_open}`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors tabular-nums ${
                        filter === key ? 'bg-white text-[#0F1B2D] shadow-xs' : 'text-slate-600 hover:text-[#0F1B2D]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Change list */}
                <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
                  {visibleChanges.length === 0 ? (
                    <p className="py-8 text-center text-[13px] text-slate-500">
                      No items in this category.
                    </p>
                  ) : (
                    visibleChanges.map((ch) => {
                      const meta = KIND_META[ch.kind];
                      return (
                        <div key={ch.id} className="py-4 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                            <span className={`font-semibold ${meta.className}`}>{meta.label}</span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-slate-500">{ch.category}</span>
                            {ch.previousStatus && ch.previousStatus !== ch.newStatus && (
                              <>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-slate-500">
                                  {STATUS_LABEL[ch.previousStatus]}
                                  <ArrowRight className="h-3 w-3" />
                                  <span className="font-medium text-[#0F1B2D]">
                                    {STATUS_LABEL[ch.newStatus]}
                                  </span>
                                </span>
                              </>
                            )}
                          </div>
                          <div className="text-[15px] font-semibold text-[#0F1B2D]">{ch.title}</div>
                          <p className="text-[14px] leading-relaxed text-slate-700">{ch.newSummary}</p>
                          {ch.quoteVerified && ch.quote && (
                            <div className="space-y-0.5 pt-0.5">
                              <div className="flex items-start gap-1.5 text-[13px] text-slate-600">
                                <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="italic text-[#0F1B2D]/85">“{ch.quote}”</span>
                                <span className="text-[12px] text-slate-400 shrink-0">
                                  from {ch.quoteSource}
                                </span>
                              </div>
                              {ch.quoteMessageRef && (
                                <div className="pl-5 text-[11.5px] text-slate-500 tabular-nums">
                                  {ch.quoteMessageRef.sender}
                                  {ch.quoteMessageRef.timestamp ? ` · ${ch.quoteMessageRef.timestamp}` : ''}
                                  {' · '}Msg #{ch.quoteMessageRef.messageIndex}
                                </div>
                              )}
                            </div>
                          )}
                          {ch.quoteLockDowngraded && (
                            <p className="flex items-start gap-1.5 text-[12px] text-[#9A4D05]">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{ch.note}</span>
                            </p>
                          )}
                          {!ch.quoteLockDowngraded && ch.note && (
                            <p className="text-[12px] text-slate-500">{ch.note}</p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
