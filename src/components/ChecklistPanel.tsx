import { useState } from 'react';
import { Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  BRIEF_STATUSES,
  type BriefStatus,
  type DeliverableCheck,
} from '../shared/types.ts';
import { formatChecklistText } from '../utils/formatBrief.ts';

interface ChecklistPanelProps {
  checklist: DeliverableCheck[];
  onToggleDone: (id: string) => void;
  onUpdateCheck: (id: string, patch: Partial<DeliverableCheck>) => void;
  onAddCheck: (item: { label: string; status: BriefStatus; owner: string }) => void;
  onDeleteCheck: (id: string) => void;
}

const STATUS_LABEL: Record<BriefStatus, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

const STATUS_COLOR: Record<BriefStatus, string> = {
  confirmed: 'text-[#047857]',
  unclear: 'text-[#B45309]',
  missing: 'text-[#991B1B]',
};

export function ChecklistPanel({
  checklist,
  onToggleDone,
  onUpdateCheck,
  onAddCheck,
  onDeleteCheck,
}: ChecklistPanelProps) {
  const [copied, setCopied] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ label: string; owner: string; status: BriefStatus } | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [newRow, setNewRow] = useState<{ label: string; owner: string; status: BriefStatus }>({
    label: '',
    owner: 'To be confirmed',
    status: 'missing',
  });

  const doneCount = checklist.filter((c) => c.done).length;

  async function handleCopy() {
    const text = formatChecklistText(checklist, true);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleSave(id: string) {
    if (!draft || !draft.label.trim()) return;
    onUpdateCheck(id, {
      label: draft.label.trim(),
      owner: draft.owner.trim() || 'To be confirmed',
      status: draft.status,
      userEdited: true,
    });
    setEditingId(null);
    setDraft(null);
  }

  function handleAdd() {
    if (!newRow.label.trim()) return;
    onAddCheck({
      label: newRow.label.trim(),
      owner: newRow.owner.trim() || 'To be confirmed',
      status: newRow.status,
    });
    setNewRow({ label: '', owner: 'To be confirmed', status: 'missing' });
    setShowAdd(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[13px] text-slate-600 tabular-nums">
          <span className="font-medium text-[#0F1B2D]">{doneCount}</span> of {checklist.length} checked off
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-[12px] font-medium text-[#1E3A8A] hover:bg-[#DBEAFE] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add task
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#047857] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#065F46] cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy checklist'}
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
          <input
            type="text"
            value={newRow.label}
            onChange={(e) => setNewRow((p) => ({ ...p, label: e.target.value }))}
            placeholder="Deliverable or sign-off check"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px]"
          />
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newRow.owner}
              onChange={(e) => setNewRow((p) => ({ ...p, owner: e.target.value }))}
              placeholder="Owner"
              className="flex-1 min-w-[160px] rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[12px]"
            />
            <select
              value={newRow.status}
              onChange={(e) => setNewRow((p) => ({ ...p, status: e.target.value as BriefStatus }))}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[12px]"
            >
              {BRIEF_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded px-3 py-1.5 text-[12px] text-slate-600 hover:bg-slate-200/70"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="rounded bg-[#0F1B2D] px-3 py-1.5 text-[12px] font-medium text-white"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {checklist.length === 0 ? (
        <div className="py-10 text-center text-[14px] text-slate-500">
          No deliverables added yet.
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
          {checklist.map((item) => {
            const isEditing = editingId === item.id && draft;
            return (
              <div key={item.id} className="flex items-start gap-3 py-3.5">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => onToggleDone(item.id)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0F6A43] focus:ring-[#0F6A43]"
                  aria-label={`Mark complete: ${item.label}`}
                />
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={draft.label}
                        onChange={(e) =>
                          setDraft((p) => (p ? { ...p, label: e.target.value } : p))
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[13px]"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={draft.owner}
                            onChange={(e) =>
                              setDraft((p) => (p ? { ...p, owner: e.target.value } : p))
                            }
                            placeholder="Owner"
                            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[12px]"
                          />
                          <select
                            value={draft.status}
                            onChange={(e) =>
                              setDraft((p) =>
                                p ? { ...p, status: e.target.value as BriefStatus } : p
                              )
                            }
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[12px]"
                          >
                            {BRIEF_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {STATUS_LABEL[s]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onDeleteCheck(item.id)}
                            className="inline-flex items-center gap-1 text-[12px] text-[#9B1C1C] hover:underline mr-2"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setDraft(null);
                            }}
                            className="rounded px-2.5 py-1 text-[12px] text-slate-600 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSave(item.id)}
                            className="rounded bg-[#1D4ED8] px-3 py-1 text-[12px] font-medium text-white"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5">
                        <div
                          className={`text-[14px] leading-snug ${
                            item.done ? 'text-slate-400 line-through' : 'text-[#0F1B2D] font-medium'
                          }`}
                        >
                          {item.label}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500">
                          <span className={`font-medium ${STATUS_COLOR[item.status]}`}>
                            {STATUS_LABEL[item.status]}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span>Owner: {item.owner || 'To be confirmed'}</span>
                          {item.userEdited && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-[#1D4ED8] font-medium">User edited</span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setDraft({
                            label: item.label,
                            owner: item.owner,
                            status: item.status,
                          });
                        }}
                        className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-[#1D4ED8] shrink-0"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
