import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  BRIEF_STATUSES,
  ITEM_CATEGORIES,
  type BriefItem,
  type BriefStatus,
  type ItemCategory,
} from '../shared/types.ts';

interface ScopeItemsPanelProps {
  items: BriefItem[];
  activeItemId: string | null;
  downgradedCount: number;
  verifiedCount: number;
  onSelectItem: (itemId: string) => void;
  onUpdateItem: (itemId: string, patch: Partial<BriefItem>) => void;
  onRevertItem: (itemId: string) => void;
  onAddItem: (item: { category: ItemCategory; title: string; status: BriefStatus; summary: string; quote: string }) => void;
  onDeleteItem: (itemId: string) => void;
}

const STATUS_LABEL: Record<BriefStatus, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

const STATUS_TEXT_CLASS: Record<BriefStatus, string> = {
  confirmed: 'text-[#047857]',
  unclear: 'text-[#B45309]',
  missing: 'text-[#991B1B]',
};

export function ScopeItemsPanel({
  items,
  activeItemId,
  downgradedCount,
  verifiedCount,
  onSelectItem,
  onUpdateItem,
  onRevertItem,
  onAddItem,
  onDeleteItem,
}: ScopeItemsPanelProps) {
  const [filter, setFilter] = useState<'all' | BriefStatus | 'edited'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{
    title: string;
    category: ItemCategory;
    status: BriefStatus;
    summary: string;
    quote: string;
  } | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [newItem, setNewItem] = useState<{
    category: ItemCategory;
    title: string;
    status: BriefStatus;
    summary: string;
    quote: string;
  }>({
    category: 'Features',
    title: '',
    status: 'missing',
    summary: 'To be confirmed',
    quote: '',
  });

  const counts = {
    all: items.length,
    confirmed: items.filter((i) => i.status === 'confirmed').length,
    unclear: items.filter((i) => i.status === 'unclear').length,
    missing: items.filter((i) => i.status === 'missing').length,
    edited: items.filter((i) => i.userEdited).length,
  };

  const filtered = items.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'edited') return item.userEdited;
    return item.status === filter;
  });

  function startEdit(item: BriefItem) {
    setEditingId(item.id);
    setDraft({
      title: item.title,
      category: item.category,
      status: item.status,
      summary: item.summary,
      quote: item.quote,
    });
  }

  function saveEdit(itemId: string) {
    if (!draft || !draft.title.trim()) return;
    onUpdateItem(itemId, {
      title: draft.title.trim(),
      category: draft.category,
      status: draft.status,
      summary: draft.summary.trim() || (draft.status === 'missing' ? 'To be confirmed' : ''),
      quote: draft.quote.trim(),
      userEdited: true,
    });
    setEditingId(null);
    setDraft(null);
  }

  function handleAddSubmit() {
    if (!newItem.title.trim()) return;
    onAddItem({
      category: newItem.category,
      title: newItem.title.trim(),
      status: newItem.status,
      summary: newItem.summary.trim() || 'To be confirmed',
      quote: newItem.quote.trim(),
    });
    setNewItem({
      category: 'Features',
      title: '',
      status: 'missing',
      summary: 'To be confirmed',
      quote: '',
    });
    setShowAdd(false);
  }

  return (
    <div className="space-y-4">
      {/* Filter toolbar (interactive functional tabs) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#E2E8F0]/75 p-1">
          {(['all', 'confirmed', 'unclear', 'missing'] as const).map((tab) => {
            const active = filter === tab;
            const label = tab === 'all' ? 'All' : STATUS_LABEL[tab];
            const activeTone =
              tab === 'confirmed'
                ? 'bg-[#047857] text-white shadow-xs'
                : tab === 'unclear'
                ? 'bg-[#B45309] text-white shadow-xs'
                : tab === 'missing'
                ? 'bg-[#991B1B] text-white shadow-xs'
                : 'bg-[#0B1730] text-white shadow-xs';
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors tabular-nums cursor-pointer ${
                  active
                    ? activeTone
                    : 'text-[#1E293B] hover:bg-white/70 hover:text-[#0B1730]'
                }`}
              >
                {label}{' '}
                <span className={active ? 'ml-1 text-white/80' : 'ml-1 text-slate-500'}>
                  {counts[tab]}
                </span>
              </button>
            );
          })}
          {counts.edited > 0 && (
            <button
              type="button"
              onClick={() => setFilter('edited')}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-[12px] font-medium transition-colors tabular-nums cursor-pointer ${
                filter === 'edited'
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-[#1D4ED8] hover:bg-white/70'
              }`}
            >
              Edited{' '}
              <span className={filter === 'edited' ? 'ml-1 text-white/80' : 'ml-1 opacity-75'}>
                {counts.edited}
              </span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-[12px] font-medium text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add item
        </button>
      </div>

      {/* Quote Lock verification summary notice */}
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-[12px] ${
        downgradedCount > 0
          ? 'border-[#FCD34D] bg-[#FFFBEB] text-[#78350F]'
          : 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]'
      }`}>
        <span>
          <span className="font-semibold">Quote Lock</span>
          <span className="mx-1.5 opacity-40">·</span>
          <span className="tabular-nums">{verifiedCount} exact quote{verifiedCount === 1 ? '' : 's'} matched word for word</span>
        </span>
        {downgradedCount > 0 ? (
          <span className="inline-flex items-center gap-1 font-semibold text-[#B45309] tabular-nums">
            <AlertTriangle className="h-3.5 w-3.5" />
            {downgradedCount} unverified label{downgradedCount === 1 ? '' : 's'} downgraded
          </span>
        ) : (
          <span className="text-[#047857] font-semibold">No unsupported Confirmed labels</span>
        )}
      </div>

      {/* Inline add form */}
      {showAdd && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#0F1B2D]">Add scope item</span>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Close add item form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={newItem.title}
              onChange={(e) => setNewItem((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Item title (e.g. Refund policy)"
              className="rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
            />
            <div className="flex gap-2">
              <select
                value={newItem.category}
                onChange={(e) =>
                  setNewItem((prev) => ({ ...prev, category: e.target.value as ItemCategory }))
                }
                className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-[13px] text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={newItem.status}
                onChange={(e) =>
                  setNewItem((prev) => ({ ...prev, status: e.target.value as BriefStatus }))
                }
                className="rounded-md border border-slate-200 bg-white px-2.5 py-2 text-[13px] text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
              >
                {BRIEF_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <textarea
            value={newItem.summary}
            onChange={(e) => setNewItem((prev) => ({ ...prev, summary: e.target.value }))}
            rows={2}
            placeholder="Summary or 'To be confirmed'"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
          />
          <input
            type="text"
            value={newItem.quote}
            onChange={(e) => setNewItem((prev) => ({ ...prev, quote: e.target.value }))}
            placeholder="Exact source quote (optional — checked by Quote Lock)"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-md px-3 py-1.5 text-[12px] font-medium text-slate-600 hover:bg-slate-200/60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddSubmit}
              className="rounded-md bg-[#0F1B2D] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#1E293B]"
            >
              Save item
            </button>
          </div>
        </div>
      )}

      {/* Structured review rows */}
      {filtered.length === 0 ? (
        <div className="py-10 text-center text-[14px] text-slate-500">
          No items match this filter.
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 border-b border-slate-200/80">
          {filtered.map((item) => {
            const isEditing = editingId === item.id && draft;
            const isActive = activeItemId === item.id;

            return (
              <div
                key={item.id}
                onClick={() => {
                  if (!isEditing && item.quoteVerified) {
                    onSelectItem(item.id);
                  }
                }}
                className={`py-4 px-3 -mx-3 rounded-lg transition-colors ${
                  isActive
                    ? 'bg-[#DBEAFE]/60'
                    : item.quoteVerified && !isEditing
                    ? 'hover:bg-[#F1F5F9] cursor-pointer'
                    : ''
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        value={draft.title}
                        onChange={(e) =>
                          setDraft((prev) => (prev ? { ...prev, title: e.target.value } : prev))
                        }
                        className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] font-medium text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <select
                          value={draft.category}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev ? { ...prev, category: e.target.value as ItemCategory } : prev
                            )
                          }
                          className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[12px] text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
                        >
                          {ITEM_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev ? { ...prev, status: e.target.value as BriefStatus } : prev
                            )
                          }
                          className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-[12px] font-medium text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
                        >
                          {BRIEF_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABEL[s]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <textarea
                      value={draft.summary}
                      onChange={(e) =>
                        setDraft((prev) => (prev ? { ...prev, summary: e.target.value } : prev))
                      }
                      rows={2}
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={draft.quote}
                      onChange={(e) =>
                        setDraft((prev) => (prev ? { ...prev, quote: e.target.value } : prev))
                      }
                      placeholder="Exact source quote (will be re-checked by Quote Lock)"
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[12px] text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        className="inline-flex items-center gap-1 text-[12px] text-[#9B1C1C] hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(null);
                            setDraft(null);
                          }}
                          className="rounded-md px-2.5 py-1 text-[12px] font-medium text-slate-600 hover:bg-slate-200/70"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(item.id)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-3 py-1 text-[12px] font-medium text-white hover:bg-[#1E40AF]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {/* Top metadata line: zero pills, clean typographic separators */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
                        <span className="font-medium text-slate-500">{item.category}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className={`font-semibold ${STATUS_TEXT_CLASS[item.status]}`}>
                          {STATUS_LABEL[item.status]}
                        </span>
                        {item.quoteVerified && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="text-slate-500">
                              Quote verified{item.quoteSource === 'reply' ? ' (reply)' : ''}
                            </span>
                          </>
                        )}
                        {item.userEdited && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className="font-medium text-[#1D4ED8]">User edited</span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        {item.userEdited && item.originalProposal && (
                          <button
                            type="button"
                            onClick={() => onRevertItem(item.id)}
                            title="Revert to original proposal"
                            className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-[#0F1B2D]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Revert
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-600 hover:text-[#1D4ED8]"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                      </div>
                    </div>

                    <div className="text-[15px] font-semibold text-[#0F1B2D] leading-snug">
                      {item.title}
                    </div>
                    <p className={`text-[14px] leading-relaxed ${item.status === 'missing' ? 'text-slate-500 italic' : 'text-slate-700'}`}>
                      {item.summary}
                    </p>

                    {item.quoteVerified && item.quote && (
                      <div className="mt-1.5 space-y-0.5">
                        <div className="flex items-start gap-1.5 text-[13px] text-slate-600">
                          <Quote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="italic text-[#0F1B2D]/80">“{item.quote}”</span>
                          <span className="ml-1 shrink-0 text-[12px] text-[#1D4ED8] hover:underline">
                            Highlight
                          </span>
                        </div>
                        {item.quoteMessageRef && (
                          <div className="pl-5 text-[11.5px] text-slate-500 tabular-nums">
                            {item.quoteMessageRef.sender}
                            {item.quoteMessageRef.timestamp ? ` · ${item.quoteMessageRef.timestamp}` : ''}
                            {' · '}Msg #{item.quoteMessageRef.messageIndex}
                          </div>
                        )}
                      </div>
                    )}

                    {item.quoteLockDowngraded && item.quoteLockReason && (
                      <p className="mt-1.5 flex items-start gap-1.5 text-[12px] text-[#9A4D05]">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>{item.quoteLockReason}</span>
                      </p>
                    )}

                    {!item.quoteVerified && item.status === 'missing' && item.reason && (
                      <p className="text-[12px] text-slate-500">{item.reason}</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
