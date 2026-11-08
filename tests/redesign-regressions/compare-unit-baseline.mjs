import fs from 'node:fs';
const directory = 'artifacts/redesign-corrections';
const baseline = JSON.parse(fs.readFileSync(`${directory}/all-tests-baseline.json`, 'utf8'));
const current = JSON.parse(fs.readFileSync(`${directory}/all-tests-current-comparison.json`, 'utf8'));
function failures(report) {
  return report.testResults.flatMap(file => file.assertionResults.filter(test => test.status === 'failed').map(test => {
    const filename = file.name.replaceAll('\\', '/').split('/Frontend/').at(-1).replace(/^\.local\/corrective-baseline\//, '');
    const message = test.failureMessages.join('\n').replace(/\u001b\[[0-9;]*m/g, '');
    return { key: `${filename} :: ${test.fullName}`, file: filename, test: test.fullName, signature: message.split('\n').slice(0, 3).join('\n'), message };
  }));
}
const before = failures(baseline), after = failures(current), oldKeys = new Set(before.map(x => x.key)), newKeys = new Set(after.map(x => x.key));
const summarize = report => ({ total: report.numTotalTests, passed: report.numPassedTests, failed: report.numFailedTests, pending: report.numPendingTests, startTime: new Date(report.startTime).toISOString(), success: report.success });
const oldFailures = new Map(before.map(x => [x.key, x]));
const result = { baseline: summarize(baseline), current: summarize(current), persisting: after.filter(x => oldKeys.has(x.key)), changedFirstLineSignatures: after.filter(x => oldKeys.has(x.key) && x.message.split('\n')[0] !== oldFailures.get(x.key).message.split('\n')[0]), newlyFailing: after.filter(x => !oldKeys.has(x.key)), noLongerFailing: before.filter(x => !newKeys.has(x.key)), caveat: 'Shared failing test identity establishes baseline failure existence, not equivalent root cause. First-line exception/assertion signatures are compared separately; full messages retained below. Concurrent edits may postdate this run.' };
fs.writeFileSync(`${directory}/unit-baseline-comparison.json`, JSON.stringify(result, null, 2));
const lines = ['# Full unit baseline comparison', '', `Baseline: ${JSON.stringify(result.baseline)}`, `Current: ${JSON.stringify(result.current)}`, '', result.caveat, '', '## Newly failing', ...result.newlyFailing.map(x => `- ${x.key}\n\n\`\`\`\n${x.signature}\n\`\`\``), '', '## No longer failing', ...result.noLongerFailing.map(x => `- ${x.key}`), '', '## Persisting failures', ...result.persisting.map(x => `- ${x.key}\n\n\`\`\`\n${x.signature}\n\`\`\``)];
fs.writeFileSync(`${directory}/unit-baseline-comparison.md`, lines.join('\n'));
console.log(JSON.stringify({ baseline: result.baseline, current: result.current, persisting: result.persisting.length, newlyFailing: result.newlyFailing.map(x => x.key), noLongerFailing: result.noLongerFailing.length }));