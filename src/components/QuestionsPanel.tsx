import { useState } from 'react';
import { Check, Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  QUESTION_PRIORITIES,
  type ClientQuestion,
  type QuestionPriority,
} from '../shared/types.ts';
import { formatQuestionsMessage } from '../utils/formatBrief.ts';

interface QuestionsPanelProps {
  questions: ClientQuestion[];
  projectTitle: string;
  onToggleQuestion: (id: string) => void;
  onUpdateQuestion: (id: string, patch: Partial<ClientQuestion>) => void;
  onAddQuestion: (q: { priority: QuestionPriority; category: string; question: string; whyItMatters: string }) => void;
  onDeleteQuestion: (id: string) => void;
  onJumpToItem?: (itemId: string) => void;
}

const PRIORITY_LABEL: Record<QuestionPriority, string> = {
  blocker: 'Blocker',
  important: 'Important',
  helpful: 'Helpful',
};

const PRIORITY_CLASS: Record<QuestionPriority, string> = {
  blocker: 'text-[#991B1B] font-semibold',
  important: 'text-[#B45309] font-semibold',
  helpful: 'text-[#1E3A8A] font-medium',
};

export function QuestionsPanel({
  questions,
  projectTitle,
  onToggleQuestion,
  onUpdateQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onJumpToItem,
}: QuestionsPanelProps) {
  const [copied, setCopied] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [draftPriority, setDraftPriority] = useState<QuestionPriority>('blocker');
  const [showAdd, setShowAdd] = useState(false);
  const [newQ, setNewQ] = useState({
    priority: 'blocker' as QuestionPriority,
    category: 'Scope',
    question: '',
    whyItMatters: '',
  });

  const sorted = [...questions].sort((a, b) => {
    const rank = { blocker: 0, important: 1, helpful: 2 };
    return rank[a.priority] - rank[b.priority];
  });

  const selectedCount = questions.filter((q) => q.included).length;

  async function handleCopy() {
    const text = formatQuestionsMessage(sorted, projectTitle);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored safely
    }
  }

  function handleSaveEdit(id: string) {
    if (!draftText.trim()) return;
    onUpdateQuestion(id, {
      question: draftText.trim(),
      priority: draftPriority,
      userEdited: true,
    });
    setEditingId(null);
  }

  function handleAdd() {
    if (!newQ.question.trim()) return;
    onAddQuestion({
      priority: newQ.priority,
      category: newQ.category.trim() || 'Scope',
      question: newQ.question.trim(),
      whyItMatters: newQ.whyItMatters.trim(),
    });
    setNewQ({ priority: 'blocker', category: 'Scope', question: '', whyItMatters: '' });
    setShowAdd(false);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[13px] text-slate-600 tabular-nums">
          Blockers shown first · <span className="font-medium text-[#0F1B2D]">{selectedCount}</span> of {questions.length} selected to copy
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1.5 text-[12px] font-medium text-[#1E3A8A] hover:bg-[#DBEAFE] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add question
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={selectedCount === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#047857] px-3.5 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-[#065F46] disabled:opacity-40 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy questions'}
          </button>
        </div>
      </div>

      {showAdd && (
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
          <div className="flex gap-2">
            <select
              value={newQ.priority}
              onChange={(e) => setNewQ((p) => ({ ...p, priority: e.target.value as QuestionPriority }))}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[12px]"
            >
              {QUESTION_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newQ.category}
              onChange={(e) => setNewQ((p) => ({ ...p, category: e.target.value }))}
              placeholder="Category"
              className="flex-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[12px]"
            />
          </div>
          <textarea
            value={newQ.question}
            onChange={(e) => setNewQ((p) => ({ ...p, question: e.target.value }))}
            rows={2}
            placeholder="Write a plain-language question for the client..."
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px]"
          />
          <input
            type="text"
            value={newQ.whyItMatters}
            onChange={(e) => setNewQ((p) => ({ ...p, whyItMatters: e.target.value }))}
            placeholder="Why it matters (internal note, optional)"
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[12px]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-md px-3 py-1 text-[12px] text-slate-600 hover:bg-slate-200/70"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAdd}
              className="rounded-md bg-[#0F1B2D] px-3 py-1 text-[12px] font-medium text-white"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="py-10 text-center text-[14px] text-slate-500">
          No open questions left. Everything needed appears to be covered.
        </div>
      ) : (
        <div className="divide-y divide-slate-200/80 border-y border-slate-200/80">
          {sorted.map((q) => {
            const isEditing = editingId === q.id;
            return (
              <div key={q.id} className="flex items-start gap-3 py-3.5">
                <input
                  type="checkbox"
                  checked={q.included}
                  onChange={() => onToggleQuestion(q.id)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  aria-label={`Include question: ${q.question}`}
                />
                <div className="flex-1 min-w-0 space-y-1">
                  {isEditing ? (
                    <div className="space-y-2">
                      <select
                        value={draftPriority}
                        onChange={(e) => setDraftPriority(e.target.value as QuestionPriority)}
                        className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[12px]"
                      >
                        {QUESTION_PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {PRIORITY_LABEL[p]}
                          </option>
                        ))}
                      </select>
                      <textarea
                        value={draftText}
                        onChange={(e) => setDraftText(e.target.value)}
                        rows={2}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[13px]"
                      />
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => onDeleteQuestion(q.id)}
                          className="inline-flex items-center gap-1 text-[12px] text-[#9B1C1C] hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded px-2.5 py-1 text-[12px] text-slate-600 hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(q.id)}
                            className="rounded bg-[#1D4ED8] px-3 py-1 text-[12px] font-medium text-white"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                        <div className="flex items-center gap-1.5">
                          <span className={PRIORITY_CLASS[q.priority]}>
                            {PRIORITY_LABEL[q.priority]}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-slate-500">{q.category}</span>
                          {q.userEdited && (
                            <>
                              <span className="text-slate-300" aria-hidden="true">·</span>
                              <span className="text-[#1D4ED8] font-medium">User edited</span>
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(q.id);
                            setDraftText(q.question);
                            setDraftPriority(q.priority);
                          }}
                          className="inline-flex items-center gap-1 text-[12px] text-slate-500 hover:text-[#1D4ED8]"
                        >
                          <Pencil className="h-3 w-3" />
                          Edit
                        </button>
                      </div>
                      <p className={`text-[14px] leading-relaxed ${q.included ? 'text-[#0F1B2D] font-medium' : 'text-slate-400 line-through'}`}>
                        {q.question}
                      </p>
                      {(q.whyItMatters || q.relatedItemId) && (
                        <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-500">
                          {q.whyItMatters && <span>{q.whyItMatters}</span>}
                          {q.relatedItemId && onJumpToItem && (
                            <button
                              type="button"
                              onClick={() => onJumpToItem(q.relatedItemId!)}
                              className="text-[#1D4ED8] hover:underline"
                            >
                              See item
                            </button>
                          )}
                        </div>
                      )}
                    </>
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
