import fs from 'node:fs';
import path from 'node:path';

const reportPath = process.argv[2] ?? '/tmp/nexus-vitest-report.json';
const catalogPath = process.argv[3] ?? 'src/modules/catalog.ts';
const outputDir = process.argv[4] ?? 'artifacts';
fs.mkdirSync(outputDir, { recursive: true });

const catalog = fs.readFileSync(catalogPath, 'utf8');
const definitions = catalog.split(/export const MODULE_CATEGORIES\s*:/, 1)[0];
const ids = [...definitions.matchAll(/\{\s*id:\s*["']([^"']+)["']/g)].map(match => match[1]);
if (ids.length !== 100 || new Set(ids).size !== 100) {
  throw new Error(`Expected exactly 100 unique catalog IDs; found ${ids.length} (${new Set(ids).size} unique).`);
}

if (!fs.existsSync(reportPath)) throw new Error(`Vitest JSON report not found: ${reportPath}`);
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const assertions = (report.testResults ?? []).flatMap(file => file.assertionResults ?? []);
const surface = new Map();
for (const assertion of assertions) {
  const name = assertion.fullName ?? assertion.title ?? '';
  const match = name.match(/(?:^|\s)([a-z0-9-]+) exposes an interactive tool surface$/i);
  if (match && ids.includes(match[1])) surface.set(match[1], assertion.status);
}

const functionalFiles = (report.testResults ?? []).filter(file =>
  /functional|tool\.test|editor\.test|spreadsheet\.test|database\.test|calendar\.test|notes\.test/i.test(file.name ?? file.file ?? '')
);
const passed = assertions.filter(test => test.status === 'passed').length;
const failed = assertions.filter(test => test.status === 'failed').length;
const pending = assertions.filter(test => ['pending', 'skipped', 'todo'].includes(test.status)).length;
const tools = ids.map(id => ({
  id,
  interaction: surface.get(id) === 'passed' ? 'PASS' : surface.get(id) === 'failed' ? 'FAIL' : 'MISSING',
}));
const interactionPassed = tools.filter(tool => tool.interaction === 'PASS').length;
const interactionFailed = tools.filter(tool => tool.interaction !== 'PASS');
const summary = {
  generatedAt: new Date().toISOString(),
  catalog: { total: ids.length, unique: new Set(ids).size },
  interactionSurface: { passed: interactionPassed, failedOrMissing: interactionFailed.length, failures: interactionFailed },
  testSuite: { assertions: assertions.length, passed, failed, pending, functionalTestFiles: functionalFiles.length },
  interpretation: 'PASS means the tool rendered and exposed at least one enabled interactive control. This report does not claim that every tool workflow is functionally validated.',
  tools,
};
fs.writeFileSync(path.join(outputDir, 'nexus-tool-audit.json'), JSON.stringify(summary, null, 2) + '\n');
const lines = [
  '# Nexus automated tool audit',
  '',
  `Generated: ${summary.generatedAt}`,
  '',
  `- Catalog: **${ids.length}/100 unique tools**`,
  `- Interactive surfaces: **${interactionPassed}/100 passed**`,
  `- Test assertions: **${passed} passed, ${failed} failed, ${pending} skipped/pending**`,
  `- Functional test files executed: **${functionalFiles.length}**`,
  '',
  '> Important: an interaction-surface pass proves rendering and the presence of an enabled control only. Functional behavior is represented by the executed test suites and is not inferred for every individual tool.',
  '',
  '| Tool ID | Interaction surface |',
  '|---|---|',
  ...tools.map(tool => `| ${tool.id} | ${tool.interaction} |`),
  '',
];
fs.writeFileSync(path.join(outputDir, 'nexus-tool-audit.md'), lines.join('\n'));
console.log(lines.join('\n'));
if (interactionFailed.length) process.exitCode = 1;
