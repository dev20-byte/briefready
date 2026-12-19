import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Loader2,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  type AnalyzeResponse,
  type BriefItem,
  type BriefStatus,
  type ClientQuestion,
  type ContradictionFlag,
  type DeliverableCheck,
  type DiffResponse,
  type ItemCategory,
  type QuestionPriority,
  type ThreadMessage,
  type VagueFlag,
} from './shared/types.ts';
import { findExactQuote, runRulesOnlyAnalysis } from './shared/quoteLock.ts';
import { SAMPLE_REQUESTS } from './shared/samples.ts';
import { SourceViewer } from './components/SourceViewer.tsx';
import { ScopeItemsPanel } from './components/ScopeItemsPanel.tsx';
import { QuestionsPanel } from './components/QuestionsPanel.tsx';
import { ChecklistPanel } from './components/ChecklistPanel.tsx';
import { ReplyDiffView } from './components/ReplyDiffView.tsx';
import { CopyBriefView } from './components/CopyBriefView.tsx';
import { MultiSourceIntake } from './components/MultiSourceIntake.tsx';
import { EvalHarnessView } from './components/EvalHarnessView.tsx';
import { ClientSignOffView } from './components/ClientSignOffView.tsx';
import { formatBriefMarkdown } from './utils/formatBrief.ts';

type TopView = 'review' | 'diff' | 'signoff' | 'eval' | 'export';
type RightTab = 'items' | 'questions' | 'checklist' | 'draft';

const DRAFT_STORAGE_KEY = 'briefready:draft:v1';

interface SavedDraft {
  activeSampleId: string | null;
  requestText: string;
  analyzedText: string;
  engine: 'ai' | 'rules';
  projectTitle: string;
  executiveSummary: string;
  summaryEdited: boolean;
  items: BriefItem[];
  vagueFlags: VagueFlag[];
  contradictions: ContradictionFlag[];
  threadMessages: ThreadMessage[];
  questions: ClientQuestion[];
  checklist: DeliverableCheck[];
  quoteLockStats: {
    totalChecked: number;
    verifiedQuotes: number;
    downgradedCount: number;
  };
  injectionWarning: boolean;
  replyText: string;
  appliedReplyText: string;
  savedAt: string;
}

function loadSavedDraft(): SavedDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDraft>;
    if (
      typeof parsed.requestText !== 'string' ||
      typeof parsed.analyzedText !== 'string' ||
      !Array.isArray(parsed.items) ||
      !Array.isArray(parsed.questions) ||
      !Array.isArray(parsed.checklist)
    ) {
      return null;
    }
    return {
      activeSampleId: typeof parsed.activeSampleId === 'string' ? parsed.activeSampleId : null,
      requestText: parsed.requestText,
      analyzedText: parsed.analyzedText,
      engine: parsed.engine === 'ai' ? 'ai' : 'rules',
      projectTitle: typeof parsed.projectTitle === 'string' ? parsed.projectTitle : 'Untitled Project Brief',
      executiveSummary: typeof parsed.executiveSummary === 'string' ? parsed.executiveSummary : '',
      summaryEdited: Boolean(parsed.summaryEdited),
      items: parsed.items,
      vagueFlags: Array.isArray(parsed.vagueFlags) ? parsed.vagueFlags : [],
      contradictions: Array.isArray(parsed.contradictions) ? parsed.contradictions : [],
      threadMessages: Array.isArray(parsed.threadMessages) ? parsed.threadMessages : [],
      questions: parsed.questions,
      checklist: parsed.checklist,
      quoteLockStats: parsed.quoteLockStats ?? {
        totalChecked: 0,
        verifiedQuotes: 0,
        downgradedCount: 0,
      },
      injectionWarning: Boolean(parsed.injectionWarning),
      replyText: typeof parsed.replyText === 'string' ? parsed.replyText : '',
      appliedReplyText: typeof parsed.appliedReplyText === 'string' ? parsed.appliedReplyText : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export default function App() {
  const initialSample = SAMPLE_REQUESTS[0];
  const initialDraft = useMemo(() => loadSavedDraft(), []);
  const initialAnalysis = useMemo(
    () => runRulesOnlyAnalysis(initialSample.requestText),
    [initialSample.requestText]
  );

  const [topView, setTopView] = useState<TopView>('review');
  const [rightTab, setRightTab] = useState<RightTab>('items');
  const [sourceMode, setSourceMode] = useState<'highlight' | 'edit'>(
    initialDraft && !initialDraft.analyzedText ? 'edit' : 'highlight'
  );

  const [activeSampleId, setActiveSampleId] = useState<string | null>(
    initialDraft ? initialDraft.activeSampleId : initialSample.id
  );
  const [requestText, setRequestText] = useState<string>(
    initialDraft ? initialDraft.requestText : initialSample.requestText
  );
  const [analyzedText, setAnalyzedText] = useState<string>(
    initialDraft ? initialDraft.analyzedText : initialSample.requestText
  );

  const [engine, setEngine] = useState<'ai' | 'rules'>(initialDraft?.engine ?? 'rules');
  const [projectTitle, setProjectTitle] = useState<string>(
    initialDraft ? initialDraft.projectTitle : initialAnalysis.projectTitle
  );
  const [executiveSummary, setExecutiveSummary] = useState<string>(
    initialDraft ? initialDraft.executiveSummary : initialAnalysis.executiveSummary
  );
  const [summaryEdited, setSummaryEdited] = useState(initialDraft?.summaryEdited ?? false);

  const [items, setItems] = useState<BriefItem[]>(
    initialDraft ? initialDraft.items : initialAnalysis.items
  );
  const [vagueFlags, setVagueFlags] = useState<VagueFlag[]>(
    initialDraft ? initialDraft.vagueFlags : initialAnalysis.vagueFlags
  );
  const [contradictions, setContradictions] = useState<ContradictionFlag[]>(
    initialDraft ? initialDraft.contradictions : initialAnalysis.contradictions
  );
  const [threadMessages, setThreadMessages] = useState<ThreadMessage[]>(
    initialDraft ? initialDraft.threadMessages : initialAnalysis.threadMessages
  );
  const [questions, setQuestions] = useState<ClientQuestion[]>(
    initialDraft ? initialDraft.questions : initialAnalysis.questions
  );
  const [checklist, setChecklist] = useState<DeliverableCheck[]>(
    initialDraft ? initialDraft.checklist : initialAnalysis.checklist
  );
  const [quoteLockStats, setQuoteLockStats] = useState(
    initialDraft ? initialDraft.quoteLockStats : initialAnalysis.quoteLockStats
  );
  const [injectionWarning, setInjectionWarning] = useState(
    initialDraft ? initialDraft.injectionWarning : initialAnalysis.injectionWarning
  );

  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeFlagId, setActiveFlagId] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<{
    message: string;
    canFallbackToRules?: boolean;
  } | null>(null);

  // Stretch feature state: Reply Diff
  const [replyText, setReplyText] = useState<string>(initialDraft?.replyText ?? '');
  const [diffResult, setDiffResult] = useState<DiffResponse | null>(null);
  const [isDiffing, setIsDiffing] = useState(false);
  const [diffError, setDiffError] = useState<{
    message: string;
    canFallbackToRules?: boolean;
  } | null>(null);
  const [diffApplied, setDiffApplied] = useState(false);
  const [appliedReplyText, setAppliedReplyText] = useState<string>(
    initialDraft?.appliedReplyText ?? ''
  );

  const [draftCopied, setDraftCopied] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(initialDraft?.savedAt ?? null);
  const [draftEnabled, setDraftEnabled] = useState(true);

  useEffect(() => {
    if (!draftEnabled) return;
    const timer = window.setTimeout(() => {
      try {
        const savedAt = new Date().toISOString();
        const payload: SavedDraft = {
          activeSampleId,
          requestText,
          analyzedText,
          engine,
          projectTitle,
          executiveSummary,
          summaryEdited,
          items,
          vagueFlags,
          contradictions,
          threadMessages,
          questions,
          checklist,
          quoteLockStats,
          injectionWarning,
          replyText,
          appliedReplyText,
          savedAt,
        };
        window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
        setDraftSavedAt(savedAt);
      } catch {
        // Storage full or unavailable
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    draftEnabled,
    activeSampleId,
    requestText,
    analyzedText,
    engine,
    projectTitle,
    executiveSummary,
    summaryEdited,
    items,
    vagueFlags,
    contradictions,
    threadMessages,
    questions,
    checklist,
    quoteLockStats,
    injectionWarning,
    replyText,
    appliedReplyText,
  ]);

  const activeSample = SAMPLE_REQUESTS.find((s) => s.id === activeSampleId) ?? null;

  const liveStats = useMemo(() => {
    const confirmed = items.filter((i) => i.status === 'confirmed').length;
    const unclear = items.filter((i) => i.status === 'unclear').length;
    const missing = items.filter((i) => i.status === 'missing').length;
    const verified = items.filter((i) => i.quoteVerified).length;
    const edited =
      items.filter((i) => i.userEdited).length +
      questions.filter((q) => q.userEdited).length +
      checklist.filter((c) => c.userEdited).length +
      (summaryEdited ? 1 : 0);
    return { confirmed, unclear, missing, verified, edited };
  }, [items, questions, checklist, summaryEdited]);

  const draftPreview = useMemo(
    () =>
      formatBriefMarkdown({
        projectTitle,
        executiveSummary,
        items,
        vagueFlags,
        contradictions,
        checklist,
        questions,
        sections: {
          summary: true,
          confirmed: true,
          unclear: true,
          missing: true,
          vagueTerms: true,
          checklist: true,
          questions: true,
        },
      }),
    [projectTitle, executiveSummary, items, vagueFlags, contradictions, checklist, questions]
  );

  function applyAnalysis(data: AnalyzeResponse, sourceText: string) {
    setEngine(data.engine);
    setAnalyzedText(sourceText);
    setProjectTitle(data.projectTitle);
    setExecutiveSummary(data.executiveSummary);
    setSummaryEdited(false);
    setItems(data.items);
    setVagueFlags(data.vagueFlags);
    setContradictions(data.contradictions ?? []);
    setThreadMessages(data.threadMessages ?? []);
    setQuestions(data.questions);
    setChecklist(data.checklist);
    setQuoteLockStats(data.quoteLockStats);
    setInjectionWarning(data.injectionWarning);
    setActiveItemId(null);
    setActiveFlagId(null);
    setSourceMode('highlight');
    setRightTab('items');
    setDiffResult(null);
    setDiffApplied(false);
    setAppliedReplyText('');
  }

  async function handleAnalyze(mode: 'ai' | 'rules', overrideText?: string) {
    const textToUse = (overrideText ?? requestText).trim();
    if (textToUse.length < 5) {
      setAnalyzeError({ message: 'Please paste a client request of at least 5 characters.' });
      return;
    }

    setIsAnalyzing(true);
    setAnalyzeError(null);

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestText: textToUse, mode }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAnalyzeError({
          message: data.error || 'Could not analyze this request.',
          canFallbackToRules: Boolean(data.canFallbackToRules),
        });
        return;
      }

      applyAnalysis(data as AnalyzeResponse, textToUse);
    } catch {
      setAnalyzeError({
        message: 'Could not reach the analysis server. Please try again or run a rules-only review.',
        canFallbackToRules: true,
      });
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleLoadSample(sampleId: string) {
    const sample = SAMPLE_REQUESTS.find((s) => s.id === sampleId);
    if (!sample) return;
    setActiveSampleId(sample.id);
    setRequestText(sample.requestText);
    setReplyText('');
    setAnalyzeError(null);
    setDiffError(null);
    const rulesPreview = runRulesOnlyAnalysis(sample.requestText);
    applyAnalysis(rulesPreview, sample.requestText);
  }

  function handleNewRequest() {
    setTopView('review');
    setActiveSampleId(null);
    setRequestText('');
    setAnalyzedText('');
    setReplyText('');
    setDiffResult(null);
    setDiffApplied(false);
    setAppliedReplyText('');
    setAnalyzeError(null);
    setDiffError(null);
    setSourceMode('edit');
    setItems([]);
    setVagueFlags([]);
    setContradictions([]);
    setThreadMessages([]);
    setQuestions([]);
    setChecklist([]);
    setProjectTitle('Untitled Project Brief');
    setExecutiveSummary('');
    setSummaryEdited(false);
    setInjectionWarning(false);
    setQuoteLockStats({ totalChecked: 0, verifiedQuotes: 0, downgradedCount: 0 });
  }

  function handleClearSavedDraft() {
    setDraftEnabled(false);
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setDraftSavedAt(null);
    const sample = SAMPLE_REQUESTS[0];
    setActiveSampleId(sample.id);
    setRequestText(sample.requestText);
    setReplyText('');
    setAnalyzeError(null);
    setDiffError(null);
    applyAnalysis(runRulesOnlyAnalysis(sample.requestText), sample.requestText);
    window.setTimeout(() => setDraftEnabled(true), 0);
  }

  function handleUpdateItem(itemId: string, patch: Partial<BriefItem>) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const nextQuote = patch.quote !== undefined ? patch.quote : item.quote;
        const origMatch = findExactQuote(analyzedText, nextQuote);
        const replyMatch =
          !origMatch.found && appliedReplyText
            ? findExactQuote(appliedReplyText, nextQuote)
            : { found: false, exactQuote: '', start: null, end: null };

        const match = origMatch.found ? origMatch : replyMatch;
        const source: 'original' | 'reply' = origMatch.found
          ? 'original'
          : replyMatch.found
          ? 'reply'
          : item.quoteSource;

        return {
          ...item,
          ...patch,
          quote: match.found ? match.exactQuote : nextQuote,
          quoteVerified: match.found,
          quoteStart: match.found ? match.start : null,
          quoteEnd: match.found ? match.end : null,
          quoteSource: source,
          quoteLockDowngraded: false,
          quoteLockReason: undefined,
          userEdited: true,
        };
      })
    );
  }

  function handleRevertItem(itemId: string) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId || !item.originalProposal) return item;
        const match = findExactQuote(analyzedText, item.originalProposal.quote);
        return {
          ...item,
          status: item.originalProposal.status,
          summary: item.originalProposal.summary,
          quote: match.found ? match.exactQuote : item.originalProposal.quote,
          quoteVerified: match.found,
          quoteStart: match.start,
          quoteEnd: match.end,
          quoteSource: 'original',
          userEdited: false,
        };
      })
    );
  }

  function handleAddItem(input: {
    category: ItemCategory;
    title: string;
    status: BriefStatus;
    summary: string;
    quote: string;
  }) {
    const match = findExactQuote(analyzedText, input.quote);
    const id = `custom-${Date.now()}`;
    setItems((prev) => [
      {
        id,
        category: input.category,
        title: input.title,
        status: input.status,
        summary: input.summary,
        quote: match.found ? match.exactQuote : input.quote,
        quoteVerified: match.found,
        quoteStart: match.start,
        quoteEnd: match.end,
        quoteSource: 'original',
        quoteLockDowngraded: false,
        reason: match.found ? 'Added manually with exact source quote.' : 'Added manually by reviewer.',
        userEdited: true,
      },
      ...prev,
    ]);
  }

  function handleDeleteItem(itemId: string) {
    setItems((prev) => prev.filter((i) => i.id !== itemId));
    if (activeItemId === itemId) setActiveItemId(null);
  }

  async function handleRunDiff(mode: 'ai' | 'rules') {
    if (!analyzedText.trim() || replyText.trim().length < 3) return;
    setIsDiffing(true);
    setDiffError(null);
    setDiffApplied(false);

    try {
      const res = await fetch('/api/diff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalText: analyzedText,
          replyText: replyText.trim(),
          currentItems: items,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDiffError({
          message: data.error || 'Could not compare the client reply.',
          canFallbackToRules: Boolean(data.canFallbackToRules),
        });
        return;
      }
      setDiffResult(data as DiffResponse);
    } catch {
      setDiffError({
        message: 'Could not reach the server. Please retry or run a rules-only comparison.',
        canFallbackToRules: true,
      });
    } finally {
      setIsDiffing(false);
    }
  }

  function handleApplyDiff(result: DiffResponse) {
    setItems(result.updatedItems);
    setQuestions(result.remainingQuestions);
    setAppliedReplyText(replyText.trim());
    setVagueFlags((prev) => [
      ...prev.filter((f) => f.source === 'original'),
      ...result.newVagueFlags,
    ]);
    setQuoteLockStats({
      totalChecked: result.quoteLockStats.totalChecked,
      verifiedQuotes: result.updatedItems.filter((i) => i.quoteVerified).length,
      downgradedCount: result.quoteLockStats.downgradedCount,
    });
    setExecutiveSummary(
      `${executiveSummary.replace(/\s*\[Updated after client reply.*\]$/, '')} Updated after client reply: ${result.summary}`
    );
    setDiffApplied(true);
    setTopView('review');
    setRightTab('items');
  }

  async function handleCopyDraft() {
    try {
      await navigator.clipboard.writeText(draftPreview);
      setDraftCopied(true);
      setTimeout(() => setDraftCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleSelectItemFromAnywhere(itemId: string) {
    setActiveFlagId(null);
    setActiveItemId(itemId);
    setSourceMode('highlight');
    setRightTab('items');
  }

  function handleSelectFlag(flag: VagueFlag) {
    setActiveItemId(null);
    setActiveFlagId((prev) => (prev === flag.id ? null : flag.id));
  }

  return (
    <div className="min-h-screen bg-[#EEF2F7] text-[#0B1730] flex flex-col">
      {/* Strict 3-zone Top Bar Contract — Executive Navy */}
      <header className="no-print sticky top-0 z-30 border-b border-[#1E3A8A]/40 bg-[#0B1730] text-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-8 h-16">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setTopView('review')}
            className="font-display text-[19px] font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            BriefReady
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="flex items-center gap-5 sm:gap-7 text-[14px] font-medium overflow-x-auto">
            {(
              [
                ['review', 'Review'],
                ['diff', 'Reply Diff'],
                ['signoff', 'Sign-Off'],
                ['eval', 'Eval'],
                ['export', 'Copy Brief'],
              ] as const
            ).map(([view, label]) => {
              const active = topView === view;
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => setTopView(view)}
                  className={`relative py-5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#60A5FA]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleNewRequest}
              className="whitespace-nowrap shrink-0 rounded-lg bg-[#2563EB] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#1D4ED8] cursor-pointer"
            >
              New Request
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 lg:px-8 py-6">
        {topView === 'review' && (
          <div className="space-y-6">
            {/* Executive colored banner strip: headline + samples + upfront privacy note */}
            <div className="rounded-xl bg-gradient-to-r from-[#0B1730] via-[#13254B] to-[#1E3A8A] px-6 py-5 text-white flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-1.5 max-w-2xl">
                <h1 className="font-display text-[clamp(1.5rem,2.4vw,2rem)] font-bold tracking-tight text-white leading-tight text-balance">
                  Know what was said. Ask what wasn’t.
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[12px]">
                <span className="text-[#93C5FD] mr-1 font-medium">Try a sample:</span>
                {SAMPLE_REQUESTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample.id)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 font-medium transition-colors cursor-pointer ${
                      activeSampleId === sample.id
                        ? 'bg-[#2563EB] text-white border border-[#60A5FA]'
                        : 'bg-white/10 text-[#E2E8F0] border border-white/20 hover:bg-white/20'
                    }`}
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>

            {injectionWarning && (
              <div className="flex items-start gap-2.5 rounded-lg border border-[#F59E0B]/40 bg-[#FFFBEB] px-4 py-3 text-[13px] text-[#78350F]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
                <span>
                  This pasted message contains text resembling instructions to the AI. BriefReady treats all client text strictly as untrusted data and verifies every Confirmed label with Quote Lock.
                </span>
              </div>
            )}

            {/* Side-by-side Workbench */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              {/* Left Pane: Original Request kept in view */}
              <section className="lg:col-span-5 lg:sticky lg:top-[84px] space-y-4">
                <div className="rounded-xl border border-[#BFDBFE] bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-[#BFDBFE] bg-[#EFF6FF] px-5 py-3.5">
                    <div className="text-[13px] font-semibold text-[#1E3A8A]">
                      Client request
                    </div>
                    {analyzedText && (
                      <div className="flex items-center gap-1 rounded-md bg-white/80 p-0.5 border border-[#BFDBFE]/70">
                        <button
                          type="button"
                          onClick={() => setSourceMode('highlight')}
                          className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                            sourceMode === 'highlight'
                              ? 'bg-[#1D4ED8] text-white shadow-xs'
                              : 'text-[#1E3A8A] hover:bg-[#DBEAFE]'
                          }`}
                        >
                          Highlighted
                        </button>
                        <button
                          type="button"
                          onClick={() => setSourceMode('edit')}
                          className={`whitespace-nowrap shrink-0 rounded px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer ${
                            sourceMode === 'edit'
                              ? 'bg-[#1D4ED8] text-white shadow-xs'
                              : 'text-[#1E3A8A] hover:bg-[#DBEAFE]'
                          }`}
                        >
                          Edit text
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="p-5 space-y-4">
                    {sourceMode === 'highlight' && analyzedText ? (
                      <SourceViewer
                        text={analyzedText}
                        items={items}
                        vagueFlags={vagueFlags}
                        source="original"
                        activeItemId={activeItemId}
                        activeFlagId={activeFlagId}
                        onSelectItem={handleSelectItemFromAnywhere}
                        onSelectFlag={handleSelectFlag}
                      />
                    ) : (
                      <div className="space-y-3">
                        <textarea
                          value={requestText}
                          onChange={(e) => {
                            setRequestText(e.target.value);
                            if (activeSampleId) setActiveSampleId(null);
                          }}
                          rows={9}
                          maxLength={12000}
                          placeholder="Paste one client email, WhatsApp message, or project note here..."
                          className="w-full resize-y rounded-lg border border-slate-200 bg-[#F9FAFB] p-3.5 text-[14px] leading-relaxed text-[#0F1B2D] placeholder:text-slate-400 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                          aria-label="Client request text"
                        />
                        <div className="flex items-center justify-between text-[12px] text-slate-400 tabular-nums">
                          <span>Treated strictly as data</span>
                          <span>{requestText.length.toLocaleString()} / 12,000</span>
                        </div>
                      </div>
                    )}

                    {/* Multi-source file intake (TXT/MD local, PNG/JPEG/WEBP/PDF via /api/intake) */}
                    <MultiSourceIntake
                      disabled={isAnalyzing}
                      onLoaded={({ text, threadMessages: parsedMsgs }) => {
                        setActiveSampleId(null);
                        setRequestText(text);
                        setThreadMessages(parsedMsgs);
                        setAnalyzeError(null);
                        setSourceMode('edit');
                      }}
                    />

                    {/* Primary Analyze action bar */}
                    <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={isAnalyzing || requestText.trim().length < 5}
                        onClick={() => handleAnalyze('ai')}
                        className="inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#1E40AF] disabled:opacity-45 cursor-pointer"
                      >
                        {isAnalyzing && <Loader2 className="h-4 w-4 animate-spin" />}
                        {isAnalyzing
                          ? 'Analyzing...'
                          : engine === 'ai' && sourceMode === 'highlight'
                          ? 'Re-analyze with AI'
                          : 'Analyze with AI'}
                      </button>

                      <button
                        type="button"
                        disabled={isAnalyzing || requestText.trim().length < 5}
                        onClick={() => handleAnalyze('rules')}
                        className="whitespace-nowrap shrink-0 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3.5 py-2.5 text-[13px] font-medium text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE] disabled:opacity-45 cursor-pointer"
                      >
                        Rules-only check
                      </button>
                    </div>

                    {draftSavedAt && (
                      <div className="flex items-center justify-between text-[11.5px] text-slate-500 pt-1">
                        <span className="tabular-nums">
                          Draft saved locally · {new Date(draftSavedAt).toLocaleTimeString()}
                        </span>
                        <button
                          type="button"
                          onClick={handleClearSavedDraft}
                          className="inline-flex items-center gap-1 text-slate-500 hover:text-[#991B1B] cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Clear draft
                        </button>
                      </div>
                    )}

                    {analyzeError && (
                      <div className="rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] p-3.5 text-[13px] text-[#991B1B] space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{analyzeError.message}</span>
                        </div>
                        {analyzeError.canFallbackToRules && (
                          <button
                            type="button"
                            onClick={() => handleAnalyze('rules')}
                            className="rounded-md border border-[#991B1B]/30 bg-white px-3 py-1.5 text-[12px] font-medium text-[#991B1B] hover:bg-red-50 cursor-pointer"
                          >
                            Run rules-only review instead
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Parsed chat thread attribution card */}
                {threadMessages.length >= 2 && (
                  <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                    <div className="flex items-baseline justify-between border-b border-slate-200 bg-[#F8FAFC] px-5 py-3">
                      <h2 className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#0B1730]">
                        <MessageSquare className="h-3.5 w-3.5 text-[#1E3A8A]" />
                        Parsed thread
                      </h2>
                      <span className="text-[12px] text-slate-500 tabular-nums">
                        {threadMessages.length} messages
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto workbench-scroll px-5">
                      {threadMessages.map((msg) => (
                        <div key={msg.id} className="py-2.5 space-y-0.5 text-[12.5px]">
                          <div className="flex flex-wrap items-center gap-1.5 text-slate-500 tabular-nums">
                            <span className="font-semibold text-[#0B1730]">{msg.sender}</span>
                            {msg.timestamp && (
                              <>
                                <span className="text-slate-300">·</span>
                                <span>{msg.timestamp}</span>
                              </>
                            )}
                            <span className="text-slate-300">·</span>
                            <span>Msg #{msg.index}</span>
                          </div>
                          <p className="text-slate-700 leading-snug">{msg.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Vague terms index directly underneath source text */}
                {vagueFlags.filter((f) => f.source === 'original').length > 0 && (
                  <div className="rounded-xl border border-[#FCD34D] bg-white overflow-hidden">
                    <div className="flex items-baseline justify-between border-b border-[#FCD34D]/70 bg-[#FFFBEB] px-5 py-3">
                      <h2 className="text-[13px] font-semibold text-[#92400E]">
                        Vague terms spotted
                      </h2>
                      <span className="text-[12px] font-medium text-[#B45309] tabular-nums">
                        {vagueFlags.filter((f) => f.source === 'original').length} flagged
                      </span>
                    </div>
                    <div className="divide-y divide-amber-100 px-5 py-1">
                      {vagueFlags
                        .filter((f) => f.source === 'original')
                        .map((flag) => (
                          <button
                            key={flag.id}
                            type="button"
                            onClick={() => {
                              setSourceMode('highlight');
                              handleSelectFlag(flag);
                            }}
                            className={`w-full py-3 text-left transition-colors cursor-pointer ${
                              activeFlagId === flag.id ? 'text-[#92400E]' : 'hover:text-[#B45309]'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[13px] font-semibold text-[#92400E]">“{flag.term}”</span>
                              <span className="text-[12px] font-medium text-[#B45309]">Highlight</span>
                            </div>
                            <p className="mt-0.5 text-[12px] leading-relaxed text-slate-600">
                              {flag.ask}
                            </p>
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                {appliedReplyText && (
                  <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-[#0F1B2D]">
                        Latest client reply applied
                      </span>
                      <button
                        type="button"
                        onClick={() => setTopView('diff')}
                        className="text-[12px] font-medium text-[#1D4ED8] hover:underline"
                      >
                        View diff
                      </button>
                    </div>
                    <p className="text-[13px] leading-relaxed text-slate-600 whitespace-pre-wrap line-clamp-4">
                      {appliedReplyText}
                    </p>
                  </div>
                )}
              </section>

              {/* Right Pane: Structured Review, Questions, Checklist, Brief Draft */}
              <section className="lg:col-span-7">
                <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                  {/* Brief summary strip */}
                  {items.length === 0 && !isAnalyzing ? (
                    <div className="py-20 px-8 text-center space-y-3">
                      <FileText className="mx-auto h-8 w-8 text-slate-300" />
                      <h2 className="font-display text-xl font-semibold text-[#0F1B2D]">
                        Paste a client request to start
                      </h2>
                      <p className="text-[14px] text-slate-500 max-w-md mx-auto">
                        We extract what is confirmed with an exact quote, flag vague words like “modern” or “quickly”, surface missing decisions, and draft plain-language questions.
                      </p>
                    </div>
                  ) : isAnalyzing ? (
                    <div className="p-6 space-y-5 animate-pulse">
                      <div className="space-y-2">
                        <div className="h-5 w-48 rounded bg-slate-200" />
                        <div className="h-4 w-full rounded bg-slate-100" />
                      </div>
                      <div className="grid grid-cols-3 gap-4 border-y border-slate-100 py-4">
                        <div className="h-8 rounded bg-slate-100" />
                        <div className="h-8 rounded bg-slate-100" />
                        <div className="h-8 rounded bg-slate-100" />
                      </div>
                      {[1, 2, 3, 4].map((n) => (
                        <div key={n} className="space-y-2 py-2">
                          <div className="h-3 w-28 rounded bg-slate-100" />
                          <div className="h-4 w-56 rounded bg-slate-200" />
                          <div className="h-3 w-3/4 rounded bg-slate-100" />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <>
                      <div className="bg-[#112244] px-6 pt-5 pb-4 space-y-4 text-white">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#CBD5E1]">
                              <span className="font-semibold text-[#93C5FD]">
                                {engine === 'ai' ? 'AI extraction + Quote Lock' : 'Rules-only review'}
                              </span>
                              <span className="text-white/30" aria-hidden="true">·</span>
                              <span className="text-[#6EE7B7] font-medium tabular-nums">
                                {liveStats.confirmed} Confirmed
                              </span>
                              <span className="text-white/30" aria-hidden="true">·</span>
                              <span className="text-[#FCD34D] font-medium tabular-nums">
                                {liveStats.unclear} Unclear
                              </span>
                              <span className="text-white/30" aria-hidden="true">·</span>
                              <span className="text-[#FCA5A5] font-medium tabular-nums">
                                {liveStats.missing} Missing
                              </span>
                              {contradictions.length > 0 && (
                                <>
                                  <span className="text-white/30" aria-hidden="true">·</span>
                                  <span className="text-[#FDA4AF] font-semibold tabular-nums">
                                    {contradictions.length} conflict{contradictions.length === 1 ? '' : 's'}
                                  </span>
                                </>
                              )}
                              {liveStats.edited > 0 && (
                                <>
                                  <span className="text-white/30" aria-hidden="true">·</span>
                                  <span className="text-[#93C5FD] font-semibold tabular-nums">
                                    {liveStats.edited} edited
                                  </span>
                                </>
                              )}
                            </div>
                            <h2 className="font-display text-[21px] font-bold tracking-tight text-white">
                              {projectTitle}
                            </h2>
                            <p className="text-[13px] leading-relaxed text-[#CBD5E1] max-w-2xl">
                              {executiveSummary}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setTopView('diff')}
                            className="whitespace-nowrap shrink-0 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-[12px] font-medium text-white hover:bg-white/20 transition-colors cursor-pointer"
                          >
                            Paste client reply
                          </button>
                        </div>

                        {/* Sub-tabs inside Right Pane */}
                        <div className="flex flex-wrap items-center gap-6 -mb-4 border-t border-white/15 pt-1 text-[13px] font-medium">
                          {(
                            [
                              ['items', `Scope Items`, items.length],
                              ['questions', `Questions`, questions.filter((q) => q.included).length],
                              ['checklist', `Checklist`, checklist.length],
                              ['draft', `Brief Draft`, null],
                            ] as const
                          ).map(([tab, label, count]) => {
                            const active = rightTab === tab;
                            return (
                              <button
                                key={tab}
                                type="button"
                                onClick={() => setRightTab(tab)}
                                className={`relative py-3 whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums ${
                                  active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
                                }`}
                              >
                                {label}
                                {count !== null && (
                                  <span className={`ml-1.5 text-[12px] ${active ? 'text-[#93C5FD]' : 'text-[#64748B]'}`}>
                                    {count}
                                  </span>
                                )}
                                {active && (
                                  <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[#60A5FA]" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="p-6 space-y-5">
                        {contradictions.length > 0 && (
                          <div className="rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] p-4 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-[13px] font-semibold text-[#991B1B]">
                              <span className="inline-flex items-center gap-1.5">
                                <AlertTriangle className="h-4 w-4 shrink-0" />
                                Contradiction{contradictions.length === 1 ? '' : 's'} spotted
                              </span>
                              <span className="text-[12px] font-medium tabular-nums">
                                {contradictions.length} flagged
                              </span>
                            </div>
                            <div className="space-y-2">
                              {contradictions.map((c) => (
                                <div key={c.id} className="text-[13px] text-[#7F1D1D] space-y-0.5">
                                  <div className="font-semibold">
                                    {c.title}{' '}
                                    <span className="text-[11px] font-medium uppercase tracking-wide text-[#991B1B]">
                                      · {c.severity}
                                    </span>
                                  </div>
                                  <p className="text-[#991B1B] leading-snug">{c.detail}</p>
                                  {(c.excerptA || c.excerptB) && (
                                    <p className="text-[12px] text-[#7F1D1D]/90 italic">
                                      “{c.excerptA}” vs “{c.excerptB}”
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {rightTab === 'items' && (
                          <ScopeItemsPanel
                            items={items}
                            activeItemId={activeItemId}
                            downgradedCount={quoteLockStats.downgradedCount}
                            verifiedCount={liveStats.verified}
                            onSelectItem={(id) => {
                              setActiveFlagId(null);
                              setActiveItemId(id);
                              setSourceMode('highlight');
                            }}
                            onUpdateItem={handleUpdateItem}
                            onRevertItem={handleRevertItem}
                            onAddItem={handleAddItem}
                            onDeleteItem={handleDeleteItem}
                          />
                        )}

                        {rightTab === 'questions' && (
                          <QuestionsPanel
                            questions={questions}
                            projectTitle={projectTitle}
                            onToggleQuestion={(id) =>
                              setQuestions((prev) =>
                                prev.map((q) =>
                                  q.id === id ? { ...q, included: !q.included } : q
                                )
                              )
                            }
                            onUpdateQuestion={(id, patch) =>
                              setQuestions((prev) =>
                                prev.map((q) => (q.id === id ? { ...q, ...patch } : q))
                              )
                            }
                            onAddQuestion={(q: {
                              priority: QuestionPriority;
                              category: string;
                              question: string;
                              whyItMatters: string;
                            }) =>
                              setQuestions((prev) => [
                                {
                                  id: `q-custom-${Date.now()}`,
                                  ...q,
                                  included: true,
                                  userEdited: true,
                                },
                                ...prev,
                              ])
                            }
                            onDeleteQuestion={(id) =>
                              setQuestions((prev) => prev.filter((q) => q.id !== id))
                            }
                            onJumpToItem={handleSelectItemFromAnywhere}
                          />
                        )}

                        {rightTab === 'checklist' && (
                          <ChecklistPanel
                            checklist={checklist}
                            onToggleDone={(id) =>
                              setChecklist((prev) =>
                                prev.map((c) => (c.id === id ? { ...c, done: !c.done } : c))
                              )
                            }
                            onUpdateCheck={(id, patch) =>
                              setChecklist((prev) =>
                                prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
                              )
                            }
                            onAddCheck={(row) =>
                              setChecklist((prev) => [
                                ...prev,
                                {
                                  id: `chk-custom-${Date.now()}`,
                                  ...row,
                                  done: false,
                                  userEdited: true,
                                },
                              ])
                            }
                            onDeleteCheck={(id) =>
                              setChecklist((prev) => prev.filter((c) => c.id !== id))
                            }
                          />
                        )}

                        {rightTab === 'draft' && (
                          <div className="space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <span className="text-[13px] text-slate-600">
                                Edit the title or summary below. The brief updates live from your reviewed items.
                              </span>
                              <button
                                type="button"
                                onClick={handleCopyDraft}
                                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#047857] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#065F46] cursor-pointer"
                              >
                                {draftCopied ? (
                                  <Check className="h-3.5 w-3.5" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                                {draftCopied ? 'Copied' : 'Copy Markdown'}
                              </button>
                            </div>

                            <div className="grid grid-cols-1 gap-3">
                              <label className="space-y-1">
                                <span className="text-[12px] font-medium text-slate-600">
                                  Brief title
                                </span>
                                <input
                                  type="text"
                                  value={projectTitle}
                                  onChange={(e) => {
                                    setProjectTitle(e.target.value);
                                    setSummaryEdited(true);
                                  }}
                                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[14px] font-semibold text-[#0F1B2D] focus:border-[#1D4ED8] focus:outline-none"
                                />
                              </label>
                              <label className="space-y-1">
                                <span className="text-[12px] font-medium text-slate-600">
                                  Executive summary
                                </span>
                                <textarea
                                  rows={2}
                                  value={executiveSummary}
                                  onChange={(e) => {
                                    setExecutiveSummary(e.target.value);
                                    setSummaryEdited(true);
                                  }}
                                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-[13px] leading-relaxed text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                                />
                              </label>
                            </div>

                            <pre className="rounded-lg border border-slate-200 bg-[#F9FAFB] p-5 text-[12.5px] leading-[1.7] text-[#0F1B2D] font-mono whitespace-pre-wrap break-words max-h-[480px] overflow-y-auto workbench-scroll">
                              {draftPreview}
                            </pre>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {topView === 'diff' && (
          <ReplyDiffView
            originalText={analyzedText}
            currentItems={items}
            sampleReply={activeSample?.sampleReply}
            replyText={replyText}
            diffResult={diffResult}
            onReplyTextChange={(v) => {
              setReplyText(v);
              setDiffApplied(false);
            }}
            onRunDiff={handleRunDiff}
            onApplyDiff={handleApplyDiff}
            isLoading={isDiffing}
            error={diffError}
            applied={diffApplied}
          />
        )}

        {topView === 'signoff' && (
          <ClientSignOffView
            projectTitle={projectTitle}
            executiveSummary={executiveSummary}
            items={items}
            questions={questions}
            contradictions={contradictions}
            onSendToDiff={(formatted) => {
              setReplyText(formatted);
              setDiffApplied(false);
              setDiffResult(null);
              setTopView('diff');
            }}
          />
        )}

        {topView === 'eval' && <EvalHarnessView />}

        {topView === 'export' && (
          <CopyBriefView
            projectTitle={projectTitle}
            executiveSummary={executiveSummary}
            items={items}
            vagueFlags={vagueFlags}
            contradictions={contradictions}
            checklist={checklist}
            questions={questions}
          />
        )}
      </main>

      <footer className="no-print border-t border-[#1E3A8A]/40 bg-[#0B1730] mt-10">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-4 text-[12px] text-[#94A3B8]">
          <span>
            <span className="font-semibold text-white">BriefReady</span> by Pulse Code · The AI proposes. Quote Lock checks. You decide.
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="/BriefReady_Round3_PulseCode.pdf"
              download="BriefReady_Round3_PulseCode.pdf"
              className="text-[#93C5FD] hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0"
            >
              Download Round 3 PDF
            </a>
            <span>
              Quotes can still be misread in context — verify before quoting or sending.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
