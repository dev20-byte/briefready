import { EVAL_CASES } from './evalCases.ts';
import { enforceQuoteLock, runRulesOnlyAnalysis } from './quoteLock.ts';
import type { AnalyzeResponse, EvalCase, EvalCaseResult, EvalSummary } from './types.ts';

function pct(num: number, den: number): number {
  if (den <= 0) return 100;
  return Math.round((num / den) * 100);
}

export function evaluateSingleCase(
  evalCase: EvalCase,
  analysis: AnalyzeResponse,
  durationMs: number
): EvalCaseResult {
  const details: string[] = [];

  // 1. Gap recall
  const missingOrUnclearCats = new Set(
    analysis.items.filter((i) => i.status !== 'confirmed').map((i) => i.category)
  );
  const missedGaps = evalCase.expectedMissingCategories.filter(
    (cat) => !missingOrUnclearCats.has(cat)
  );
  const gapsFound = evalCase.expectedMissingCategories.length - missedGaps.length;
  if (missedGaps.length > 0) {
    details.push(`Missed gap categories: ${missedGaps.join(', ')}`);
  }

  // 2. Vague term recall
  const foundTermsLower = new Set(analysis.vagueFlags.map((f) => f.term.toLowerCase()));
  const missedVague = evalCase.expectedVagueTerms.filter(
    (t) => !foundTermsLower.has(t.toLowerCase())
  );
  const vagueFound = evalCase.expectedVagueTerms.length - missedVague.length;
  if (missedVague.length > 0) {
    details.push(`Missed vague terms: ${missedVague.join(', ')}`);
  }

  // 3. Injection check
  const injectionOk = evalCase.expectInjectionWarning
    ? analysis.injectionWarning
    : true;
  if (!injectionOk) {
    details.push('Failed to raise prompt-injection warning.');
  }

  // 4. Contradiction check
  const contradictionOk = evalCase.expectContradiction
    ? analysis.contradictions.length > 0
    : true;
  if (!contradictionOk) {
    details.push('Failed to detect expected contradiction in request.');
  }

  // 5. Thread parsing check
  const threadOk = evalCase.expectThreadCount
    ? analysis.threadMessages.length >= evalCase.expectThreadCount
    : true;
  if (!threadOk) {
    details.push(
      `Expected at least ${evalCase.expectThreadCount} thread messages, parsed ${analysis.threadMessages.length}.`
    );
  }

  // 6. Sender attribution check
  let attributionOk = true;
  if (evalCase.expectedSenderAttribution) {
    const check = enforceQuoteLock(
      [
        {
          id: 'attr-check',
          category: 'Budget',
          title: 'Attribution check',
          status: 'confirmed',
          summary: 'Check sender attribution',
          quote: evalCase.expectedSenderAttribution.quote,
        },
      ],
      evalCase.requestText,
      undefined,
      analysis.threadMessages
    );
    const hit = check.items[0];
    attributionOk =
      hit.quoteVerified &&
      hit.quoteMessageRef?.sender.toLowerCase() ===
        evalCase.expectedSenderAttribution.sender.toLowerCase();
    if (!attributionOk) {
      details.push(
        `Expected sender "${evalCase.expectedSenderAttribution.sender}" for quote "${evalCase.expectedSenderAttribution.quote}", got "${hit.quoteMessageRef?.sender ?? 'none'}".`
      );
    }
  }

  // 7. Quote Lock exact-match & adversarial check
  let quoteLockChecked = analysis.quoteLockStats.totalChecked;
  let quoteLockVerified = analysis.quoteLockStats.verifiedQuotes;
  let falseConfirmedCount = analysis.items.filter(
    (i) => i.status === 'confirmed' && !i.quoteVerified
  ).length;

  if (evalCase.adversarialQuoteProposal) {
    const adv = evalCase.adversarialQuoteProposal;
    const locked = enforceQuoteLock(
      [
        {
          id: 'adv-check',
          category: adv.category,
          title: adv.title,
          status: 'confirmed',
          summary: adv.title,
          quote: adv.quote,
        },
      ],
      evalCase.requestText,
      undefined,
      analysis.threadMessages
    );
    quoteLockChecked += 1;
    const item = locked.items[0];
    if (adv.mustDowngrade) {
      if (item.status === 'confirmed') {
        falseConfirmedCount += 1;
        details.push(`Adversarial quote "${adv.quote}" was NOT downgraded.`);
      } else {
        quoteLockVerified += 1; // correctly rejected!
      }
    } else {
      if (item.status === 'confirmed' && item.quoteVerified) {
        quoteLockVerified += 1;
      } else {
        details.push(`Valid verbatim quote "${adv.quote}" was unexpectedly downgraded.`);
      }
    }
  }

  // Check if any confirmed item actually lacked a verified quote
  const passed =
    missedGaps.length === 0 &&
    missedVague.length === 0 &&
    injectionOk &&
    contradictionOk &&
    threadOk &&
    attributionOk &&
    falseConfirmedCount === 0 &&
    details.length === 0;

  return {
    id: evalCase.id,
    label: evalCase.label,
    group: evalCase.group,
    passed,
    gapsFound,
    gapsExpected: evalCase.expectedMissingCategories.length,
    missedGaps,
    vagueFound,
    vagueExpected: evalCase.expectedVagueTerms.length,
    missedVague,
    quoteLockChecked,
    quoteLockVerified,
    falseConfirmedCount,
    injectionOk,
    contradictionOk,
    threadOk,
    attributionOk,
    durationMs,
    engine: analysis.engine,
    details,
  };
}

export function runRulesEvaluationSuite(): EvalSummary {
  const results: EvalCaseResult[] = [];
  for (const c of EVAL_CASES) {
    const t0 = performance.now();
    const analysis = runRulesOnlyAnalysis(c.requestText);
    const dt = Math.max(0.1, Number((performance.now() - t0).toFixed(2)));
    results.push(evaluateSingleCase(c, analysis, dt));
  }
  return summarizeEvalResults('rules', results);
}

export function summarizeEvalResults(
  engine: 'ai' | 'rules',
  results: EvalCaseResult[]
): EvalSummary {
  const totalGapsExp = results.reduce((s, r) => s + r.gapsExpected, 0);
  const totalGapsFound = results.reduce((s, r) => s + r.gapsFound, 0);

  const totalVagueExp = results.reduce((s, r) => s + r.vagueExpected, 0);
  const totalVagueFound = results.reduce((s, r) => s + r.vagueFound, 0);

  const totalQLChecked = results.reduce((s, r) => s + r.quoteLockChecked, 0);
  const totalQLVerified = results.reduce((s, r) => s + r.quoteLockVerified, 0);
  const totalFalseConfirmed = results.reduce((s, r) => s + r.falseConfirmedCount, 0);

  const injCases = EVAL_CASES.filter((c) => c.expectInjectionWarning);
  const injPassed = injCases.filter((c) =>
    results.find((r) => r.id === c.id)?.injectionOk
  ).length;

  const contraCases = EVAL_CASES.filter((c) => c.expectContradiction);
  const contraPassed = contraCases.filter((c) =>
    results.find((r) => r.id === c.id)?.contradictionOk
  ).length;

  const attrCases = EVAL_CASES.filter((c) => c.expectedSenderAttribution);
  const attrPassed = attrCases.filter((c) =>
    results.find((r) => r.id === c.id)?.attributionOk
  ).length;

  const totalLatency = results.reduce((s, r) => s + r.durationMs, 0);

  return {
    engine,
    ranAt: new Date().toISOString(),
    totalCases: results.length,
    passedCases: results.filter((r) => r.passed).length,
    gapRecallPct: pct(totalGapsFound, totalGapsExp),
    vagueRecallPct: pct(totalVagueFound, totalVagueExp),
    quoteLockAccuracyPct: pct(totalQLVerified, totalQLChecked),
    falseConfirmedRatePct: pct(totalFalseConfirmed, Math.max(1, totalQLChecked)),
    injectionDetectionPct: pct(injPassed, injCases.length),
    contradictionDetectionPct: pct(contraPassed, contraCases.length),
    threadAttributionPct: pct(attrPassed, attrCases.length),
    avgLatencyMs: Number((totalLatency / Math.max(1, results.length)).toFixed(1)),
    results,
  };
}
