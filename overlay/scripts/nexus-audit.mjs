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
const suites = report.testResults ?? [];
const assertions = suites.flatMap(file => (file.assertionResults ?? []).map(test => ({
  ...test,
  sourceFile: (file.name ?? file.file ?? '').replaceAll('\\', '/'),
})));
const surface = new Map();
for (const assertion of assertions) {
  const name = assertion.fullName ?? assertion.title ?? '';
  const match = name.match(/(?:^|\s)([a-z0-9-]+) exposes an interactive tool surface$/i);
  if (match && ids.includes(match[1])) surface.set(match[1], assertion.status);
}

// Explicit evidence map: a tool is functional only when its named behavioral test
// actually appears in the Vitest JSON report and passes. Interface smoke tests do not count.
const coverageCases = [
  ['tasks','productivity-tools.functional.test.tsx','creates, changes status, searches and deletes a task'],
  ['tasks','productivity-tools.functional.test.tsx','persists task priority, deadline and tags'],
  ['kanban','kanban-gantt-quick-notes.functional.test.tsx','Kanban crée une carte'],
  ['gantt','kanban-gantt-quick-notes.functional.test.tsx','Gantt crée une tâche'],
  ['calendar','calendar-tool.test.tsx','creates an event and shows it in month, week and day views'],
  ['calendar','calendar-tool.test.tsx','edits event details and persists an all-day event'],
  ['pomodoro','time-tools.functional.test.tsx','switches Pomodoro mode'],
  ['habits','habit-tool.test.tsx','saves daily and weekly check-ins'],
  ['habits','habit-tool.test.tsx','allows a check-in to be undone'],
  ['habits','habit-tool.test.tsx','records a weekly check-in on a prior day'],
  ['goals','productivity-tools.functional.test.tsx','creates a goal, increments and decrements progress'],
  ['quick-notes','kanban-gantt-quick-notes.functional.test.tsx','Notes rapides met à jour la note auto-enregistrée'],
  ['notes','notes.test.tsx','creates, searches, archives and restores a note in IndexedDB'],
  ['mind-map','creative-writing.functional.test.tsx','creates a mind map hierarchy'],
  ['wiki','structured-tool.specialized.functional.test.tsx','wiki: creates linked pages'],
  ['weekly-planner','structured-tool.specialized.functional.test.tsx','weekly planner: creates, edits and deletes'],
  ['routine','structured-tool.specialized.functional.test.tsx','routine: tracks completed steps'],
  ['word','word-editor.functional.test.tsx','edits rich text, updates counters and auto-saves'],
  ['markdown','creative-writing.functional.test.tsx','auto-saves Markdown and renders a formatted preview'],
  ['block-editor','block-editor.test.tsx','creates a table block and persists its cells'],
  ['word-counter','module-workbench.functional.test.tsx','counts words, characters, sentences and paragraphs'],
  ['spellcheck','learning-tools.functional.test.tsx','auto-saves text and displays accurate word and character counts'],
  ['lorem','module-workbench.functional.test.tsx','generates the requested amount of Lorem content'],
  ['text-diff','module-workbench.functional.test.tsx','detects removed and added text'],
  ['case-converter','module-workbench.functional.test.tsx','converts text case'],
  ['passwords','module-workbench.functional.test.tsx','generates a password with the selected length'],
  ['name-generator','module-workbench.functional.test.tsx','generates the requested number of names'],
  ['quotes','module-workbench.functional.test.tsx','saves and removes a quote favorite'],
  ['code','creative-writing.functional.test.tsx','changes code language and persists code and language together'],
  ['spreadsheet','spreadsheet-ui.test.tsx','edits cells and calculates a French formula in the real grid'],
  ['database','database-tool.test.tsx','supports text, number, date, select and checkbox fields'],
  ['forms','data-tools.functional.test.tsx','validates numeric and required checkbox fields'],
  ['polls','data-tools.functional.test.tsx','keeps votes isolated between polls'],
  ['csv-import','data-tools.functional.test.tsx','parses quoted CSV delimiters'],
  ['csv-export','remaining-variants.functional.test.tsx','exports CSV with semicolon delimiters'],
  ['charts','storage-reporting.functional.test.tsx','builds and persists a chart'],
  ['data-dashboard','storage-reporting.functional.test.tsx','aggregates existing local module data'],
  ['filters','data-tools.functional.test.tsx','filters imported rows and sorts the visible results'],
  ['pivots','data-tools.functional.test.tsx','aggregates imported numeric values by category'],
  ['budget','remaining-variants.functional.test.tsx','persists the monthly budget limit'],
  ['expenses','personal-wellness.functional.test.tsx','records an expense and calculates the monthly total'],
  ['income','remaining-variants.functional.test.tsx','records income separately from expenses'],
  ['invoices','invoice-tool.test.tsx','creates a document with multiple line items and persists them'],
  ['estimates','remaining-variants.functional.test.tsx','creates a quote with a calculated total'],
  ['loan','module-workbench.functional.test.tsx','calculates a loan payment and amortization schedule'],
  ['interest','module-workbench.functional.test.tsx','calculates compound interest'],
  ['currency','personal-wellness.functional.test.tsx','converts using a manual rate'],
  ['portfolio','personal-wellness.functional.test.tsx','calculates portfolio valuation'],
  ['savings','remaining-variants.functional.test.tsx','persists savings progress'],
  ['sport','structured-tool.functional.test.tsx','sport accepts data and persists a record'],
  ['sleep','structured-tool.specialized.functional.test.tsx','sleep tracker calculates an overnight duration'],
  ['food','structured-tool.specialized.functional.test.tsx','food diary stores a selected meal'],
  ['water','productivity-tools.functional.test.tsx','tracks daily water intake'],
  ['meditation','personal-wellness.functional.test.tsx','changes meditation duration'],
  ['breathing','personal-wellness.functional.test.tsx','starts, pauses and resets a breathing exercise'],
  ['gratitude','structured-tool.functional.test.tsx','gratitude accepts data and persists a record'],
  ['mood','structured-tool.specialized.functional.test.tsx','mood tracker renders the correct chart levels'],
  ['bmi','module-workbench.functional.test.tsx','calculates BMI from kilograms and centimetres'],
  ['activity','activity-tool.test.tsx','records, pauses, resumes, saves and deletes'],
  ['flashcards','learning-tools.functional.test.tsx','creates a flashcard, reveals its answer'],
  ['quiz','learning-tools.functional.test.tsx','creates quiz questions and scores a completed attempt'],
  ['reading','structured-tool.specialized.functional.test.tsx','reading tracker calculates progress'],
  ['library','structured-tool.functional.test.tsx','library accepts data and persists a record'],
  ['courses','structured-tool.functional.test.tsx','courses accepts data and persists a record'],
  ['study-plan','structured-tool.specialized.functional.test.tsx','study plan saves a revision session'],
  ['progress','structured-tool.functional.test.tsx','progress accepts data and persists a record'],
  ['vocabulary','learning-tools.functional.test.tsx','creates, searches, reveals, edits and deletes vocabulary'],
  ['conjugation','learning-tools.functional.test.tsx','conjugates irregular and regular verbs'],
  ['multiplication','module-workbench.functional.test.tsx','asks a multiplication question and scores a correct answer'],
  ['contacts','personal-wellness.functional.test.tsx','creates, searches, edits and deletes a contact'],
  ['bookmarks','organization-tools.functional.test.tsx','creates, searches, edits and deletes a bookmark'],
  ['files','storage-reporting.functional.test.tsx','imports a file, renames it and deletes it'],
  ['photos','remaining-variants.functional.test.tsx','rejects non-image files in the Photos module'],
  ['voice-notes','voice-notes.functional.test.tsx','requests microphone access only after a click'],
  ['documents','remaining-variants.functional.test.tsx','stores documents in the documents module namespace'],
  ['templates','structured-tool.functional.test.tsx','templates accepts data and persists a record'],
  ['search','organization-tools.functional.test.tsx','indexes local records and finds matching content'],
  ['tags','organization-tools.functional.test.tsx','creates, edits and deletes a tag'],
  ['archive','organization-tools.functional.test.tsx','archives an active record and restores it'],
  ['calculator','module-workbench.functional.test.tsx','calculates and records arithmetic'],
  ['converter','module-workbench.functional.test.tsx','converts kilometres to miles'],
  ['timer','time-tools.functional.test.tsx','selects and resets a timer preset'],
  ['stopwatch','time-tools.functional.test.tsx','starts, records a lap, pauses and resets'],
  ['alarm','time-tools.functional.test.tsx','creates, persists and deletes an alarm'],
  ['random','module-workbench.functional.test.tsx','generates unique random numbers'],
  ['dice','module-workbench.functional.test.tsx','rolls the requested number of dice'],
  ['draw','module-workbench.functional.test.tsx','draws winners without replacement'],
  ['counter','module-workbench.functional.test.tsx','increments, decrements and persists the counter'],
  ['pins','pins-tool.test.tsx','creates, searches, edits and deletes pinned notes'],
  ['clipboard','organization-tools.functional.test.tsx','saves, copies through the UI action'],
  ['capture','storage-reporting.functional.test.tsx','reports unsupported screen capture'],
  ['audio','audio-variant.functional.test.tsx','loads and deletes audio recordings in its own namespace'],
  ['brainstorm','creative-writing.functional.test.tsx','generates ideas from keywords'],
  ['moodboard','remaining-variants.functional.test.tsx','creates and removes a moodboard inspiration card'],
  ['palette','module-workbench.functional.test.tsx','creates five valid hexadecimal palette colors'],
  ['project-names','module-workbench.functional.test.tsx','generates a project name'],
  ['slogans','module-workbench.functional.test.tsx','generates a slogan'],
  ['ideas','structured-tool.functional.test.tsx','ideas accepts data and persists a record'],
  ['storyboard','structured-tool.functional.test.tsx','storyboard accepts data and persists a record'],
  ['novel','structured-tool.functional.test.tsx','novel accepts data and persists a record'],
  ['characters','structured-tool.functional.test.tsx','characters accepts data and persists a record'],
  ['universe','structured-tool.functional.test.tsx','universe accepts data and persists a record'],
];

// The generic structured component has a parameterized test per ID; these are
// individual test cases, not a single smoke-test pass.
for (const id of ['sleep','sport','food','mood','gratitude','reading','library','courses','study-plan','progress','routine','weekly-planner','knowledge','wiki','ideas','templates','journal','activity','pins','storyboard','novel','characters','universe']) {
  coverageCases.push([id, 'structured-tool.functional.test.tsx', `${id} accepts data and persists a record`]);
}
for (const id of ['sleep','sport','food','mood','gratitude','reading','library','courses','study-plan','progress','knowledge','ideas','templates','journal','storyboard','novel','characters','universe']) {
  coverageCases.push([id, 'structured-tool.functional.test.tsx', `${id} updates, filters and deletes saved records`]);
}

const functionalById = new Map(ids.map(id => [id, []]));
for (const [id, fileName, testName] of coverageCases) {
  if (!functionalById.has(id)) throw new Error(`Coverage manifest references unknown tool: ${id}`);
  const matches = assertions.filter(test =>
    test.sourceFile.endsWith('/' + fileName) &&
    (test.fullName ?? test.title ?? '').includes(testName)
  );
  for (const test of matches) functionalById.get(id).push({
    file: fileName,
    test: test.fullName ?? test.title ?? '',
    status: test.status,
  });
}

const functionalStatus = entries => {
  if (entries.some(entry => entry.status === 'failed')) return 'FAIL';
  if (entries.length > 0 && entries.every(entry => entry.status === 'passed')) return 'PASS';
  return 'NOT_TESTED';
};
const passed = assertions.filter(test => test.status === 'passed').length;
const failed = assertions.filter(test => test.status === 'failed').length;
const pending = assertions.filter(test => ['pending', 'skipped', 'todo'].includes(test.status)).length;
const tools = ids.map(id => {
  const surfaceAssertion = assertions.find(test => (test.fullName ?? test.title ?? '').endsWith(`${id} exposes an interactive tool surface`));
  const evidence = functionalById.get(id);
  return {
    id,
    interaction: surfaceAssertion?.status === 'passed' ? 'PASS' : surfaceAssertion?.status === 'failed' ? 'FAIL' : 'MISSING',
    functional: functionalStatus(evidence),
    evidence,
  };
});
const interactionPassed = tools.filter(tool => tool.interaction === 'PASS').length;
const functionalPassed = tools.filter(tool => tool.functional === 'PASS').length;
const functionalFailed = tools.filter(tool => tool.functional === 'FAIL');
const functionalMissing = tools.filter(tool => tool.functional === 'NOT_TESTED');
const summary = {
  generatedAt: new Date().toISOString(),
  catalog: { total: ids.length, unique: new Set(ids).size },
  interactionSurface: {
    passed: interactionPassed,
    failedOrMissing: tools.filter(tool => tool.interaction !== 'PASS').length,
  },
  functionalCoverage: {
    passed: functionalPassed,
    failed: functionalFailed.length,
    notTested: functionalMissing.length,
    failures: functionalFailed,
    missing: functionalMissing.map(({ id }) => id),
  },
  testSuite: { assertions: assertions.length, passed, failed, pending },
  interpretation: 'A functional PASS requires at least one explicitly mapped behavioral test for that exact tool ID to pass. An interaction-surface PASS only proves rendering and an enabled control.',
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
  `- Functional coverage: **${functionalPassed}/100 passed**`,
  `- Functional failures: **${functionalFailed.length}**`,
  `- Not yet functionally tested: **${functionalMissing.length}**`,
  `- Test assertions: **${passed} passed, ${failed} failed, ${pending} skipped/pending**`,
  '',
  '> A functional PASS requires a named behavioral test associated with that exact tool ID. Interface rendering alone never counts as functional coverage.',
  '',
  '| Tool ID | Interface | Functional | Evidence |',
  '|---|---|---|---|',
  ...tools.map(tool => `| ${tool.id} | ${tool.interaction} | ${tool.functional} | ${tool.evidence.map(item => item.test).join('; ').replaceAll('|', '\\|') || '—'} |`),
  '',
];
fs.writeFileSync(path.join(outputDir, 'nexus-tool-audit.md'), lines.join('\n'));
console.log(lines.join('\n'));
if (interactionPassed !== 100 || functionalPassed !== 100 || functionalFailed.length || failed || pending) {
  console.error(`Coverage gate failed: ${functionalPassed}/100 functional, ${functionalFailed.length} failed, ${functionalMissing.length} not tested; ${failed} failed assertions, ${pending} pending.`);
  process.exitCode = 1;
}
