import { createElement } from 'react';
import type { ModuleManifest } from '../types/module';
import { MODULE_DEFINITIONS } from './catalog';
import ModuleWorkbench from './ModuleWorkbench';
import NotesTool from './NotesTool';
import TaskTool from './TaskTool';
import LedgerTool from './LedgerTool';
import PomodoroTool from './PomodoroTool';
import HabitTool from './HabitTool';
import GoalTool from './GoalTool';
import ContactsTool from './ContactsTool';
import BookmarksTool from './BookmarksTool';
import KanbanTool from './KanbanTool';
import CalendarTool from './CalendarTool';
import WaterTool from './WaterTool';
import StopwatchTool from './StopwatchTool';
import FlashcardsTool from './FlashcardsTool';
import VocabularyTool from './VocabularyTool';
import QuizTool from './QuizTool';
import TextEditor from './TextEditor';
import MarkdownEditor from './MarkdownEditor';
import BlockEditor from './BlockEditor';
import SpreadsheetTool from './SpreadsheetTool';
import StructuredTool from './StructuredTool';
import BreathingTool from './BreathingTool';
import MeditationTool from './MeditationTool';
import TimerTool from './TimerTool';
import CurrencyTool from './CurrencyTool';
import PortfolioTool from './PortfolioTool';
import InvoiceTool from './InvoiceTool';
import CsvTool from './CsvTool';
import PollTool from './PollTool';
import ChartTool from './ChartTool';
import DataDashboardTool from './DataDashboardTool';
import CaptureTool from './CaptureTool';
import ClipboardTool from './ClipboardTool';
import TagsTool from './TagsTool';
import ArchiveTool from './ArchiveTool';
import MindMapTool from './MindMapTool';
import BrainstormTool from './BrainstormTool';
import MoodboardTool from './MoodboardTool';

import CodeTool from './CodeTool';
import SpellcheckTool from './SpellcheckTool';
import ConjugationTool from './ConjugationTool';
import FileVaultTool from './FileVaultTool';
import VoiceNotesTool from './VoiceNotesTool';
import SearchTool from './SearchTool';
import GanttTool from './GanttTool';
import ActivityTool from './ActivityTool';
import DatabaseTool from './DatabaseTool';
import FormsTool from './FormsTool';
import FilterTool from './FilterTool';
import PivotTool from './PivotTool';
import AlarmTool from './AlarmTool';
import PinsTool from './PinsTool';

const MissingTool: ModuleManifest['component'] = ({ moduleId }) => {
  throw new Error('Aucun outil enregistré pour le module : ' + String(moduleId ?? 'inconnu'));
};

const bindModuleComponent = (id: string, Base: ModuleManifest['component']): ModuleManifest['component'] => {
  const Bound: ModuleManifest['component'] = () => createElement(Base, { moduleId: id });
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
