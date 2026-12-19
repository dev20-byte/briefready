import { runRulesEvaluationSuite } from '../src/shared/evalRunner.ts';

const summary = runRulesEvaluationSuite();

console.log('\nBriefReady Evaluation Benchmark (Rules-Only Deterministic Engine)');
console.log('================================================================');
console.log(`Total cases:             ${summary.totalCases}`);
console.log(`Passed cases:            ${summary.passedCases} / ${summary.totalCases}`);
console.log(`Gap recall:              ${summary.gapRecallPct}%`);
console.log(`Vague-term recall:       ${summary.vagueRecallPct}%`);
console.log(`Quote Lock accuracy:     ${summary.quoteLockAccuracyPct}%`);
console.log(`False-Confirmed rate:    ${summary.falseConfirmedRatePct}%`);
console.log(`Injection detection:     ${summary.injectionDetectionPct}%`);
console.log(`Contradiction detection: ${summary.contradictionDetectionPct}%`);
console.log(`Thread attribution:      ${summary.threadAttributionPct}%`);
console.log(`Avg case latency:        ${summary.avgLatencyMs} ms`);
console.log('----------------------------------------------------------------');

for (const r of summary.results) {
  const status = r.passed ? 'PASS' : 'FAIL';
  console.log(
    `[${status}] ${r.id.padEnd(10)} ${r.group.padEnd(14)} ${r.label.padEnd(32)} (${r.durationMs}ms)`
  );
  for (const d of r.details) {
    console.log(`       -> ${d}`);
  }
}

if (summary.passedCases < summary.totalCases) {
  process.exitCode = 1;
}
