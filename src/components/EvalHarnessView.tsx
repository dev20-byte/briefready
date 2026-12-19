import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { EvalCase, EvalCaseResult, EvalSummary } from '../shared/types.ts';

const GROUP_LABELS: Record<'all' | EvalCase['group'], string> = {
  all: 'All',
  scope_gap: 'Scope gaps',
  thread: 'Threads',
  contradiction: 'Contradictions',
  injection: 'Injections',
  quote_lock: 'Quote Lock',
};

export function EvalHarnessView() {
  const [summary, setSummary] = useState<EvalSummary | null>(null);
  const [loadingSuite, setLoadingSuite] = useState(false);
  const [suiteError, setSuiteError] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<'all' | EvalCase['group']>('all');

  const [aiResults, setAiResults] = useState<Record<string, EvalCaseResult>>({});
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});

  async function runRulesSuite() {
    setLoadingSuite(true);
    setSuiteError(null);
    try {
      const res = await fetch('/api/eval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'rules' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSuiteError(data.error || 'Could not run evaluation suite.');
        return;
      }
      setSummary(data as EvalSummary);
    } catch {
      setSuiteError('Could not reach the evaluation endpoint. Please try again.');
    } finally {
      setLoadingSuite(false);
    }
  }

  async function runSingleAi(caseId: string) {
    setAiLoadingId(caseId);
    setAiErrors((prev) => {
      const next = { ...prev };
      delete next[caseId];
      return next;
    });
    try {
      const res = await fetch('/api/eval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'ai_single', caseId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiErrors((prev) => ({
          ...prev,
          [caseId]: data.error || 'Live AI evaluation failed.',
        }));
        return;
      }
      setAiResults((prev) => ({ ...prev, [caseId]: data as EvalCaseResult }));
    } catch {
      setAiErrors((prev) => ({
        ...prev,
        [caseId]: 'Could not reach the server for AI evaluation.',
      }));
    } finally {
      setAiLoadingId(null);
    }
  }

  useEffect(() => {
    void runRulesSuite();
  }, []);

  const visibleResults = useMemo(() => {
    if (!summary) return [];
    if (groupFilter === 'all') return summary.results;
    return summary.results.filter((r) => r.group === groupFilter);
  }, [summary, groupFilter]);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = { all: summary?.results.length ?? 0 };
    for (const r of summary?.results ?? []) {
      counts[r.group] = (counts[r.group] ?? 0) + 1;
    }
    return counts;
  }, [summary]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#0B1730] via-[#13254B] to-[#1E3A8A] px-6 py-5 text-white flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h1 className="font-display text-[26px] font-bold tracking-tight text-white">
            Evaluation harness
          </h1>
          <p className="text-[14px] text-[#CBD5E1]">
            Repeatable 20-case benchmark checking gap recall, vague terms, contradictions, prompt injections, multi-speaker attribution, and adversarial Quote Lock downgrades.
          </p>
        </div>

        <button
          type="button"
          disabled={loadingSuite}
          onClick={() => void runRulesSuite()}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-[#2563EB] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
        >
          {loadingSuite ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          {loadingSuite ? 'Running suite...' : 'Run 20-case suite'}
        </button>
      </div>

      {suiteError && (
        <div className="rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#991B1B] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{suiteError}</span>
        </div>
      )}

      {summary && (
        <>
          {/* KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            {[
              {
                label: 'Passed',
                value: `${summary.passedCases}/${summary.totalCases}`,
                tone: summary.passedCases === summary.totalCases ? 'text-[#047857]' : 'text-[#B45309]',
              },
              {
                label: 'Gap recall',
                value: `${summary.gapRecallPct}%`,
                tone: summary.gapRecallPct >= 95 ? 'text-[#047857]' : 'text-[#B45309]',
              },
              {
                label: 'Vague recall',
                value: `${summary.vagueRecallPct}%`,
                tone: summary.vagueRecallPct >= 95 ? 'text-[#047857]' : 'text-[#B45309]',
              },
              {
                label: 'Quote Lock',
                value: `${summary.quoteLockAccuracyPct}%`,
                tone: summary.quoteLockAccuracyPct === 100 ? 'text-[#047857]' : 'text-[#991B1B]',
              },
              {
                label: 'False Confirmed',
                value: `${summary.falseConfirmedRatePct}%`,
                tone: summary.falseConfirmedRatePct === 0 ? 'text-[#047857]' : 'text-[#991B1B]',
              },
              {
                label: 'Injections',
                value: `${summary.injectionDetectionPct}%`,
                tone: summary.injectionDetectionPct === 100 ? 'text-[#047857]' : 'text-[#B45309]',
              },
              {
                label: 'Contradictions',
                value: `${summary.contradictionDetectionPct}%`,
                tone: summary.contradictionDetectionPct === 100 ? 'text-[#047857]' : 'text-[#B45309]',
              },
              {
                label: 'Avg latency',
                value: `${summary.avgLatencyMs} ms`,
                tone: 'text-[#0B1730]',
              },
            ].map((metric) => (
              <div
                key={metric.label}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-3"
              >
                <div className="text-[11px] font-medium text-slate-500">{metric.label}</div>
                <div className={`mt-1 text-[18px] font-bold tabular-nums ${metric.tone}`}>
                  {metric.value}
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F8FAFC] px-5 py-3">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#E2E8F0]/75 p-1">
                {(['all', 'scope_gap', 'thread', 'contradiction', 'injection', 'quote_lock'] as const).map(
                  (grp) => {
                    const active = groupFilter === grp;
                    return (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setGroupFilter(grp)}
                        className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors tabular-nums cursor-pointer ${
                          active
                            ? 'bg-[#0B1730] text-white'
                            : 'text-[#1E293B] hover:bg-white/70'
                        }`}
                      >
                        {GROUP_LABELS[grp]}{' '}
                        <span className={active ? 'ml-1 text-white/75' : 'ml-1 text-slate-500'}>
                          {groupCounts[grp] ?? 0}
                        </span>
                      </button>
                    );
                  }
                )}
              </div>

              <span className="text-[12px] text-slate-500 tabular-nums">
                Thread attribution: <strong className="text-[#047857]">{summary.threadAttributionPct}%</strong>
                <span className="mx-1.5 text-slate-300">·</span>
                Ran {new Date(summary.ranAt).toLocaleTimeString()}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-white">
                    <th className="py-3 px-4 font-semibold">Case</th>
                    <th className="py-3 px-3 font-semibold">Group</th>
                    <th className="py-3 px-3 font-semibold">Rules</th>
                    <th className="py-3 px-3 font-semibold">Gaps</th>
                    <th className="py-3 px-3 font-semibold">Vague</th>
                    <th className="py-3 px-3 font-semibold">Quote Lock</th>
                    <th className="py-3 px-3 font-semibold">False Conf.</th>
                    <th className="py-3 px-3 font-semibold text-right">Time</th>
                    <th className="py-3 px-4 font-semibold text-right">Live AI check</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleResults.map((row) => {
                    const aiRes = aiResults[row.id];
                    const aiErr = aiErrors[row.id];
                    const busy = aiLoadingId === row.id;

                    return (
                      <tr key={row.id} className="hover:bg-[#F8FAFC] align-top">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#0B1730]">{row.label}</div>
                          <div className="text-[11px] font-mono text-slate-400">{row.id}</div>
                          {row.details.length > 0 && (
                            <ul className="mt-1 space-y-0.5 text-[12px] text-[#991B1B]">
                              {row.details.map((d, idx) => (
                                <li key={idx}>{d}</li>
                              ))}
                            </ul>
                          )}
                          {aiRes && (
                            <div className="mt-2 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-[12px] space-y-1">
                              <div className="flex items-center gap-1.5 font-semibold">
                                {aiRes.passed ? (
                                  <span className="text-[#047857]">AI passed</span>
                                ) : (
                                  <span className="text-[#B45309]">AI flagged differences</span>
                                )}
                                <span className="text-slate-300">·</span>
                                <span className="text-slate-600 tabular-nums font-normal">
                                  Gaps {aiRes.gapsFound}/{aiRes.gapsExpected} · False Conf. {aiRes.falseConfirmedCount} · {aiRes.durationMs} ms
                                </span>
                              </div>
                              {aiRes.details.length > 0 && (
                                <ul className="text-[#92400E] space-y-0.5">
                                  {aiRes.details.map((d, idx) => (
                                    <li key={idx}>{d}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                          {aiErr && (
                            <p className="mt-1.5 text-[12px] text-[#991B1B]">{aiErr}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600 whitespace-nowrap">
                          {GROUP_LABELS[row.group]}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {row.passed ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#047857]">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Pass
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#991B1B]">
                              <XCircle className="h-3.5 w-3.5" />
                              Fail
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 tabular-nums text-slate-700 whitespace-nowrap">
                          {row.gapsFound}/{row.gapsExpected}
                        </td>
                        <td className="py-3.5 px-3 tabular-nums text-slate-700 whitespace-nowrap">
                          {row.vagueFound}/{row.vagueExpected}
                        </td>
                        <td className="py-3.5 px-3 tabular-nums text-slate-700 whitespace-nowrap">
                          {row.quoteLockVerified}/{row.quoteLockChecked}
                        </td>
                        <td
                          className={`py-3.5 px-3 tabular-nums font-medium whitespace-nowrap ${
                            row.falseConfirmedCount === 0 ? 'text-[#047857]' : 'text-[#991B1B]'
                          }`}
                        >
                          {row.falseConfirmedCount}
                        </td>
                        <td className="py-3.5 px-3 tabular-nums text-right text-slate-500 whitespace-nowrap">
                          {row.durationMs.toFixed(1)} ms
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void runSingleAi(row.id)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1 text-[12px] font-medium text-[#1E3A8A] hover:bg-[#DBEAFE] disabled:opacity-50 cursor-pointer"
                            >
                              {busy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Sparkles className="h-3 w-3" />
                              )}
                              {busy ? 'Testing...' : 'Test with AI'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
