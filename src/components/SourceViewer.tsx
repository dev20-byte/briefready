import { useEffect, useMemo, useRef } from 'react';
import type { BriefItem, BriefStatus, VagueFlag } from '../shared/types.ts';

interface HighlightSpan {
  id: string;
  start: number;
  end: number;
  kind: 'item' | 'vague';
  status?: BriefStatus;
  label: string;
  detail: string;
  itemId?: string;
}

interface SourceViewerProps {
  text: string;
  items: BriefItem[];
  vagueFlags: VagueFlag[];
  source: 'original' | 'reply';
  activeItemId: string | null;
  activeFlagId: string | null;
  onSelectItem: (itemId: string) => void;
  onSelectFlag: (flag: VagueFlag) => void;
}

interface Segment {
  text: string;
  start: number;
  end: number;
  spans: HighlightSpan[];
}

export function SourceViewer({
  text,
  items,
  vagueFlags,
  source,
  activeItemId,
  activeFlagId,
  onSelectItem,
  onSelectFlag,
}: SourceViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const spans = useMemo<HighlightSpan[]>(() => {
    const out: HighlightSpan[] = [];
    for (const item of items) {
      if (
        item.quoteVerified &&
        item.quoteSource === source &&
        item.quoteStart !== null &&
        item.quoteEnd !== null &&
        item.quoteEnd > item.quoteStart &&
        item.quoteEnd <= text.length
      ) {
        out.push({
          id: `item-${item.id}`,
          start: item.quoteStart,
          end: item.quoteEnd,
          kind: 'item',
          status: item.status,
          label: item.title,
          detail: item.summary,
          itemId: item.id,
        });
      }
    }
    for (const flag of vagueFlags) {
      if (flag.source === source && flag.end > flag.start && flag.end <= text.length) {
        out.push({
          id: flag.id,
          start: flag.start,
          end: flag.end,
          kind: 'vague',
          label: `Vague term: "${flag.term}"`,
          detail: flag.why,
        });
      }
    }
    return out;
  }, [text, items, vagueFlags, source]);

  // Slice text along all unique boundary indices so overlapping quotes & vague terms render cleanly
  const segments = useMemo<Segment[]>(() => {
    if (!text) return [];
    const bounds = new Set<number>([0, text.length]);
    for (const s of spans) {
      bounds.add(s.start);
      bounds.add(s.end);
    }
    const sorted = [...bounds].sort((a, b) => a - b);
    const segs: Segment[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const start = sorted[i];
      const end = sorted[i + 1];
      if (end <= start) continue;
      const active = spans.filter((s) => s.start <= start && s.end >= end);
      segs.push({
        text: text.slice(start, end),
        start,
        end,
        spans: active,
      });
    }
    return segs;
  }, [text, spans]);

  // Scroll the active highlighted span into view when clicked from the review panel
  useEffect(() => {
    if (!activeItemId && !activeFlagId) return;
    const selector = activeItemId
      ? `[data-item-ids~="${CSS.escape(activeItemId)}"]`
      : `[data-flag-ids~="${CSS.escape(activeFlagId!)}"]`;
    const el = containerRef.current?.querySelector(selector);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeItemId, activeFlagId]);

  const activeFlag = vagueFlags.find((f) => f.id === activeFlagId) ?? null;

  return (
    <div ref={containerRef} className="space-y-4">
      <div className="whitespace-pre-wrap break-words text-[15px] leading-[1.8] text-[#0F1B2D] font-normal">
        {segments.map((seg) => {
          if (seg.spans.length === 0) {
            return <span key={`${seg.start}-${seg.end}`}>{seg.text}</span>;
          }

          const itemSpans = seg.spans.filter((s) => s.kind === 'item');
          const vagueSpans = seg.spans.filter((s) => s.kind === 'vague');
          const itemIds = itemSpans.map((s) => s.itemId).filter(Boolean).join(' ');
          const flagIds = vagueSpans.map((s) => s.id).join(' ');

          const isConfirmed = itemSpans.some((s) => s.status === 'confirmed');
          const isUnclearItem = itemSpans.some((s) => s.status === 'unclear');
          const isVague = vagueSpans.length > 0;
          const isActive =
            (activeItemId && itemSpans.some((s) => s.itemId === activeItemId)) ||
            (activeFlagId && vagueSpans.some((s) => s.id === activeFlagId));

          // Color strictly paired with explicit legend labels & title tooltips
          let styleClass = 'rounded-[3px] px-0.5 py-[1px] transition-colors cursor-pointer ';
          if (isVague && !isConfirmed) {
            styleClass += 'bg-[#FEF3C7] text-[#78350F] underline decoration-dashed decoration-[#B45309] underline-offset-4 hover:bg-[#FDE68A]';
          } else if (isConfirmed && isVague) {
            styleClass += 'bg-[#D1FAE5] text-[#064E3B] underline decoration-dashed decoration-[#B45309] underline-offset-4 hover:bg-[#A7F3D0]';
          } else if (isConfirmed) {
            styleClass += 'bg-[#D1FAE5] text-[#064E3B] hover:bg-[#A7F3D0]';
          } else if (isUnclearItem) {
            styleClass += 'bg-[#FEF3C7] text-[#78350F] hover:bg-[#FDE68A]';
          } else {
            styleClass += 'bg-[#FEF3C7] text-[#78350F] hover:bg-[#FDE68A]';
          }
          if (isActive) {
            styleClass += ' quote-active';
          }

          const tooltip = seg.spans.map((s) => s.label).join(' · ');

          return (
            <mark
              key={`${seg.start}-${seg.end}`}
              data-item-ids={itemIds || undefined}
              data-flag-ids={flagIds || undefined}
              title={tooltip}
              onClick={() => {
                if (itemSpans.length > 0 && itemSpans[0].itemId) {
                  onSelectItem(itemSpans[0].itemId);
                } else if (vagueSpans.length > 0) {
                  const found = vagueFlags.find((f) => f.id === vagueSpans[0].id);
                  if (found) onSelectFlag(found);
                }
              }}
              className={styleClass}
            >
              {seg.text}
            </mark>
          );
        })}
      </div>

      {/* Inline explanation for clicked vague term */}
      {activeFlag && activeFlag.source === source && (
        <div className="rounded-lg border border-[#F59E0B]/50 bg-[#FFFBEB] px-3.5 py-3 text-[13px] text-[#78350F]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-semibold text-[#92400E]">Vague term: “{activeFlag.term}”</span>
            <span className="text-[12px] text-[#B45309] tabular-nums">
              Chars {activeFlag.start}–{activeFlag.end}
            </span>
          </div>
          <p className="mt-1 leading-relaxed text-[#78350F]">{activeFlag.why}</p>
          <p className="mt-1.5 text-[12px] text-[#92400E]">
            <span className="font-semibold">Suggested question:</span> {activeFlag.ask}
          </p>
        </div>
      )}

      {/* Quiet color legend with explicit text labels (never hue-only) */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-slate-200 pt-3 text-[12px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-[2px] bg-[#D1FAE5] border border-[#34D399]" aria-hidden="true" />
          Confirmed (exact quote)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-[2px] bg-[#FEF3C7] border border-[#FBBF24]" aria-hidden="true" />
          Unclear or vague term
        </span>
        <span className="text-[#1D4ED8] font-medium">Click any highlight to inspect</span>
      </div>
    </div>
  );
}
