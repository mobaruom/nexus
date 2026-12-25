import { createElement, lazy, Suspense, useEffect, useState } from 'react';
import type { ModuleManifest } from '../types/module';
import { subscribeChanges } from '../lib/broadcast';
import { MODULE_DEFINITIONS } from './catalog';
const ModuleWorkbench = lazy(() => import('./ModuleWorkbench'));
const NotesTool = lazy(() => import('./NotesTool'));
const TaskTool = lazy(() => import('./TaskTool'));
const LedgerTool = lazy(() => import('./LedgerTool'));
const PomodoroTool = lazy(() => import('./PomodoroTool'));
const HabitTool = lazy(() => import('./HabitTool'));
const GoalTool = lazy(() => import('./GoalTool'));
const ContactsTool = lazy(() => import('./ContactsTool'));
const BookmarksTool = lazy(() => import('./BookmarksTool'));
const KanbanTool = lazy(() => import('./KanbanTool'));
const CalendarTool = lazy(() => import('./CalendarTool'));
const WaterTool = lazy(() => import('./WaterTool'));
const StopwatchTool = lazy(() => import('./StopwatchTool'));
const FlashcardsTool = lazy(() => import('./FlashcardsTool'));
const VocabularyTool = lazy(() => import('./VocabularyTool'));
const QuizTool = lazy(() => import('./QuizTool'));
const TextEditor = lazy(() => import('./TextEditor'));
const MarkdownEditor = lazy(() => import('./MarkdownEditor'));
const BlockEditor = lazy(() => import('./BlockEditor'));
const SpreadsheetTool = lazy(() => import('./SpreadsheetTool'));
const StructuredTool = lazy(() => import('./StructuredTool'));
const BreathingTool = lazy(() => import('./BreathingTool'));
const MeditationTool = lazy(() => import('./MeditationTool'));
const TimerTool = lazy(() => import('./TimerTool'));
const CurrencyTool = lazy(() => import('./CurrencyTool'));
const PortfolioTool = lazy(() => import('./PortfolioTool'));
const InvoiceTool = lazy(() => import('./InvoiceTool'));
const CsvTool = lazy(() => import('./CsvTool'));
const PollTool = lazy(() => import('./PollTool'));
const ChartTool = lazy(() => import('./ChartTool'));
const DataDashboardTool = lazy(() => import('./DataDashboardTool'));
const CaptureTool = lazy(() => import('./CaptureTool'));
const ClipboardTool = lazy(() => import('./ClipboardTool'));
const TagsTool = lazy(() => import('./TagsTool'));
const ArchiveTool = lazy(() => import('./ArchiveTool'));
const MindMapTool = lazy(() => import('./MindMapTool'));
const BrainstormTool = lazy(() => import('./BrainstormTool'));
const MoodboardTool = lazy(() => import('./MoodboardTool'));

const CodeTool = lazy(() => import('./CodeTool'));
const SpellcheckTool = lazy(() => import('./SpellcheckTool'));
const ConjugationTool = lazy(() => import('./ConjugationTool'));
const FileVaultTool = lazy(() => import('./FileVaultTool'));
const VoiceNotesTool = lazy(() => import('./VoiceNotesTool'));
const SearchTool = lazy(() => import('./SearchTool'));
const GanttTool = lazy(() => import('./GanttTool'));
const ActivityTool = lazy(() => import('./ActivityTool'));
const DatabaseTool = lazy(() => import('./DatabaseTool'));
const FormsTool = lazy(() => import('./FormsTool'));
const FilterTool = lazy(() => import('./FilterTool'));
const PivotTool = lazy(() => import('./PivotTool'));
const AlarmTool = lazy(() => import('./AlarmTool'));
const PinsTool = lazy(() => import('./PinsTool'));

const moduleTables: Record<string, string[]> = {
  tasks: ['tasks'],
  kanban: ['kanbanColumns', 'kanbanCards'],
  calendar: ['events'],
  habits: ['habits'],
  goals: ['goals'],
  notes: ['notes'],
  contacts: ['contacts'],
  bookmarks: ['bookmarks'],
  files: ['files'],
  documents: ['files', 'documents'],
  photos: ['photos'],
  'voice-notes': ['audioNotes'],
  audio: ['audioNotes'],
  'quick-notes': ['settings'],
  spreadsheet: ['spreadsheets'],
  invoices: ['invoices'],
  estimates: ['invoices'],
  expenses: ['transactions'],
  income: ['transactions'],
  budget: ['transactions'],
  database: ['databases'],
  forms: ['forms'],
  'csv-import': ['settings'],
  'csv-export': ['settings'],
};

const belongsToModule = (moduleId: string, change: { table: string; id: string }) => {
  if (change.table === 'modules') return false;
  if (change.table === 'settings') {
    return change.id === 'module-data:' + moduleId || change.id === 'module-settings:' + moduleId;
  }
  return (moduleTables[moduleId] ?? [moduleId]).includes(change.table);
};

const MissingTool: ModuleManifest['component'] = ({ moduleId }) => {
  throw new Error('Aucun outil enregistré pour le module : ' + String(moduleId ?? 'inconnu'));
};

const bindModuleComponent = (id: string, Base: ModuleManifest['component']): ModuleManifest['component'] => {
  const Bound: ModuleManifest['component'] = () => {
    const [revision, setRevision] = useState(0);
    useEffect(() => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const unsubscribe = subscribeChanges(change => {
        if (!belongsToModule(id, change)) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          timer = undefined;
          setRevision(current => current + 1);
        }, 80);
      });
      return () => {
        unsubscribe();
        if (timer) clearTimeout(timer);
      };
    }, [id]);
    return createElement('div', { 'data-module-id': id }, createElement(Suspense, { key: revision, fallback: createElement('p', { 'data-module-loading': id, className: 'text-sm text-slate-500' }, 'Chargement du module…') }, createElement(Base, { moduleId: id })));
  };
  Bound.displayName = `${id.replace(/(^|-)([a-z])/g, match => match.replace('-', '').toUpperCase())}Module`;
  return Bound;
};

export const MODULE_REGISTRY: ModuleManifest[] = MODULE_DEFINITIONS.map(definition => {
  const baseComponent: ModuleManifest['component'] =
    ['notes', 'quick-notes'].includes(definition.id) ? NotesTool
    : definition.id === 'tasks' ? TaskTool
    : definition.id === 'kanban' ? KanbanTool
    : definition.id === 'calendar' ? CalendarTool
    : definition.id === 'water' ? WaterTool
    : definition.id === 'stopwatch' ? StopwatchTool
    : definition.id === 'flashcards' ? FlashcardsTool
    : definition.id === 'vocabulary' ? VocabularyTool
    : definition.id === 'quiz' ? QuizTool
    : definition.id === 'word' ? TextEditor
    : definition.id === 'markdown' ? MarkdownEditor
    : definition.id === 'block-editor' ? BlockEditor
    : definition.id === 'code' ? CodeTool
    : definition.id === 'spellcheck' ? SpellcheckTool
    : definition.id === 'conjugation' ? ConjugationTool
    : ['files','documents','photos'].includes(definition.id) ? FileVaultTool
    : definition.id === 'capture' ? CaptureTool
    : definition.id === 'clipboard' ? ClipboardTool
    : definition.id === 'tags' ? TagsTool
    : definition.id === 'archive' ? ArchiveTool
    : definition.id === 'mind-map' ? MindMapTool
    : definition.id === 'brainstorm' ? BrainstormTool
    : definition.id === 'moodboard' ? MoodboardTool
    : ['voice-notes','audio'].includes(definition.id) ? VoiceNotesTool
    : definition.id === 'search' ? SearchTool
    : definition.id === 'gantt' ? GanttTool
    : definition.id === 'activity' ? ActivityTool
    : definition.id === 'database' ? DatabaseTool
    : definition.id === 'forms' ? FormsTool
    : definition.id === 'filters' ? FilterTool
    : definition.id === 'pivots' ? PivotTool
    : definition.id === 'alarm' ? AlarmTool
    : definition.id === 'pins' ? PinsTool
    : definition.id === 'spreadsheet' ? SpreadsheetTool
    : definition.id === 'breathing' ? BreathingTool
    : definition.id === 'meditation' ? MeditationTool
    : definition.id === 'timer' ? TimerTool
    : definition.id === 'currency' ? CurrencyTool
    : definition.id === 'portfolio' ? PortfolioTool
    : ['invoices','estimates'].includes(definition.id) ? InvoiceTool
    : ['csv-import','csv-export'].includes(definition.id) ? CsvTool
    : definition.id === 'polls' ? PollTool
    : definition.id === 'charts' ? ChartTool
    : definition.id === 'data-dashboard' ? DataDashboardTool
    : ['sleep','sport','food','mood','gratitude','reading','library','courses','study-plan','progress','routine','weekly-planner','knowledge','wiki','ideas','templates','journal','activity','pins','storyboard','novel','characters','universe'].includes(definition.id) ? StructuredTool
    : definition.id === 'contacts' ? ContactsTool
    : definition.id === 'bookmarks' ? BookmarksTool
    : definition.id === 'pomodoro' ? PomodoroTool
    : definition.id === 'habits' ? HabitTool
    : ['goals', 'savings'].includes(definition.id) ? GoalTool
    : ['expenses', 'income', 'budget'].includes(definition.id) ? LedgerTool
    : ['word-counter', 'case-converter', 'passwords', 'calculator', 'bmi', 'loan', 'interest', 'converter', 'random', 'dice', 'draw', 'counter', 'lorem', 'text-diff', 'name-generator', 'quotes', 'palette', 'multiplication', 'project-names', 'slogans'].includes(definition.id) ? ModuleWorkbench
    : MissingTool;

  return {
    ...definition,
    version: '1.0.0',
    defaultSize: 'md',
    component: bindModuleComponent(definition.id, baseComponent),
    canDisable: true,
    canResize: true,
    canMove: true,
    keywords: [definition.name.toLowerCase(), definition.category, definition.description.toLowerCase()],
  };
});
export const MODULE_BY_ID = new Map(MODULE_REGISTRY.map(module => [module.id, module]));
