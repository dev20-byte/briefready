import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type {
  BriefItem,
  ClientQuestion,
  ContradictionFlag,
  DeliverableCheck,
  VagueFlag,
} from '../shared/types.ts';
import {
  formatBriefMarkdown,
  formatBriefPlainText,
  formatQuestionsMessage,
  type ExportSections,
} from '../utils/formatBrief.ts';

interface CopyBriefViewProps {
  projectTitle: string;
  executiveSummary: string;
  items: BriefItem[];
  vagueFlags: VagueFlag[];
  contradictions: ContradictionFlag[];
  checklist: DeliverableCheck[];
  questions: ClientQuestion[];
}

export function CopyBriefView({
  projectTitle,
  executiveSummary,
  items,
  vagueFlags,
  contradictions,
  checklist,
  questions,
}: CopyBriefViewProps) {
  const [format, setFormat] = useState<'markdown' | 'plain' | 'questions'>('markdown');
  const [copied, setCopied] = useState(false);
  const [sections, setSections] = useState<ExportSections>({
    summary: true,
    confirmed: true,
    unclear: true,
    missing: true,
    vagueTerms: true,
    checklist: true,
    questions: true,
  });

  const output = useMemo(() => {
    if (format === 'questions') {
      return formatQuestionsMessage(questions, projectTitle);
    }
    const payload = {
      projectTitle,
      executiveSummary,
      items,
      vagueFlags,
      contradictions,
      checklist,
      questions,
      sections,
    };
    return format === 'markdown' ? formatBriefMarkdown(payload) : formatBriefPlainText(payload);
  }, [format, projectTitle, executiveSummary, items, vagueFlags, contradictions, checklist, questions, sections]);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center space-y-3">
        <h2 className="font-display text-2xl font-semibold text-[#0F1B2D]">
          Ready to export
        </h2>
        <p className="text-[15px] text-slate-600">
          Analyze a client request in the Review workspace first. Your live, edited project brief, deliverables checklist, and client-ready questions will appear here for one-click copy.
        </p>
      </div>
    );
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleDownload() {
    const ext = format === 'markdown' ? 'md' : 'txt';
    const slug = (projectTitle || 'project-brief')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([output], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'brief'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const toggleItems: Array<{ key: keyof ExportSections; label: string }> = [
    { key: 'summary', label: 'Executive summary' },
    { key: 'confirmed', label: 'Confirmed scope (with quotes)' },
    { key: 'unclear', label: 'Needs clarification' },
    { key: 'missing', label: 'To be confirmed (missing)' },
    { key: 'vagueTerms', label: 'Vague terms to define' },
    { key: 'checklist', label: 'Deliverables checklist' },
    { key: 'questions', label: 'Priority client questions' },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#0B1730] via-[#13254B] to-[#1E3A8A] px-6 py-5 text-white flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-[26px] font-bold tracking-tight text-white">
            Copy & export brief
          </h1>
          <p className="text-[14px] text-[#CBD5E1]">
            Generated live from your reviewed and edited items. Unknowns stay labeled To be confirmed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-[13px] font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Download {format === 'markdown' ? '.md' : '.txt'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-[#059669] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#047857] transition-colors cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy to clipboard'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="text-[13px] font-semibold text-[#0F1B2D]">Format</div>
            <div className="flex flex-col gap-1">
              {(
                [
                  ['markdown', 'Markdown Brief', 'Best for Notion, GitHub, or docs'],
                  ['plain', 'Plain Text Summary', 'Best for email or Slack handoff'],
                  ['questions', 'Client Questions Only', 'Polite message ready to send'],
                ] as const
              ).map(([key, title, desc]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFormat(key)}
                  className={`text-left rounded-lg border px-3.5 py-2.5 transition-colors ${
                    format === key
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#0F1B2D]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[13px] font-semibold">{title}</div>
                  <div className="text-[12px] text-slate-500">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          {format !== 'questions' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="text-[13px] font-semibold text-[#0F1B2D]">Included sections</div>
              <div className="space-y-2">
                {toggleItems.map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2.5 text-[13px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sections[key]}
                      onChange={() =>
                        setSections((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#1E3A8A]/20 bg-[#112244] px-5 py-3 text-[12px] text-[#CBD5E1]">
              <span className="font-medium text-white">
                {format === 'markdown'
                  ? 'Markdown preview'
                  : format === 'plain'
                  ? 'Plain text preview'
                  : 'Client message preview'}
              </span>
              <span className="tabular-nums text-[#93C5FD]">{output.length.toLocaleString()} characters</span>
            </div>
            <pre className="p-6 text-[13px] leading-[1.7] text-[#0B1730] font-mono whitespace-pre-wrap break-words max-h-[620px] overflow-y-auto workbench-scroll">
              {output}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
