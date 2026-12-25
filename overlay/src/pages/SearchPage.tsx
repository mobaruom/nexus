import { useMemo, useRef, useState } from "react";
import { CalendarDays, Search, Tag, ArrowUpRight, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { globalSearch, type GlobalSearchResult } from "../lib/search";
import { MODULE_BY_ID } from "../modules/registry";
import { useModulesStore } from "../store/useModulesStore";

const TABLE_MODULE: Record<string, string> = {
  kanbanColumns: "kanban",
  kanbanCards: "kanban",
  events: "calendar",
  transactions: "expenses",
  journalEntries: "journal",
  audioNotes: "voice-notes",
  documents: "documents",
};

function moduleForResult(result: GlobalSearchResult) {
  if (MODULE_BY_ID.has(result.table)) return result.table;
  return TABLE_MODULE[result.table] ?? result.table;
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}

function tagsFor(record: Record<string, unknown>) {
  const value = record.value as Record<string, unknown> | undefined;
  const tags = record.tags ?? value?.tags;
  if (!Array.isArray(tags)) return [];
  return tags
    .filter((tag): tag is string => typeof tag === "string" && tag.trim().length > 0)
    .map((tag) => tag.trim());
}

function dateFor(record: Record<string, unknown>) {
  const value = record.value as Record<string, unknown> | undefined;
  for (const key of ["updatedAt", "createdAt", "date", "dueDate", "startAt"]) {
    const candidate = record[key] ?? value?.[key];
    if (typeof candidate !== "string" && typeof candidate !== "number") continue;
    const date = new Date(candidate);
    if (!Number.isNaN(date.getTime())) return date;
  }
  return undefined;
}

function displayDate(date: Date | undefined) {
  return date
    ? date.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";
}

export default function SearchPage() {
  const navigate = useNavigate();
  const requestId = useRef(0);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [moduleFilter, setModuleFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const run = async (value: string) => {
    setQuery(value);
    setActiveIndex(0);
    const currentRequest = ++requestId.current;
    if (!value.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const found = await globalSearch(value);
      if (currentRequest === requestId.current) setResults(found);
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  };

  const moduleOptions = useMemo(
    () =>
      Array.from(new Set(results.map(moduleForResult))).sort((a, b) =>
        a.localeCompare(b, "fr"),
      ),
    [results],
  );
  const tagOptions = useMemo(
    () =>
      Array.from(new Set(results.flatMap((result) => tagsFor(result.record)))).sort(
        (a, b) => a.localeCompare(b, "fr"),
      ),
    [results],
  );

  const filteredResults = useMemo(() => {
    const from = dateFrom ? new Date(dateFrom + "T00:00:00").getTime() : undefined;
    const to = dateTo ? new Date(dateTo + "T23:59:59").getTime() : undefined;
    return results.filter((result) => {
      const moduleId = moduleForResult(result);
      if (moduleFilter !== "all" && moduleId !== moduleFilter) return false;
      const tags = tagsFor(result.record);
      if (tagFilter !== "all" && !tags.includes(tagFilter)) return false;
      const date = dateFor(result.record)?.getTime();
      if (from !== undefined && (date === undefined || date < from)) return false;
      if (to !== undefined && (date === undefined || date > to)) return false;
      return true;
    });
  }, [results, moduleFilter, tagFilter, dateFrom, dateTo]);

  const groups = useMemo(() => {
    const grouped = new Map<string, GlobalSearchResult[]>();
    for (const result of filteredResults) {
      const moduleId = moduleForResult(result);
      const group = grouped.get(moduleId) ?? [];
      group.push(result);
      grouped.set(moduleId, group);
    }
    return Array.from(grouped.entries());
  }, [filteredResults]);

  const openResult = async (result: GlobalSearchResult) => {
    const moduleId = moduleForResult(result);
    if (!MODULE_BY_ID.has(moduleId)) {
      navigate("/settings");
      return;
    }
    await useModulesStore.getState().load();
    const state = useModulesStore
      .getState()
      .modules.find((module) => module.id === moduleId);
    if (state && !state.enabled) {
      await useModulesStore.getState().update(moduleId, { enabled: true });
    }
    navigate(`/module/${moduleId}`);
  };

  const normalizedQuery = normalize(query.trim());

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-[.18em] text-indigo-300">
          Recherche transversale
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-100">
          Retrouver vos données.
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          La recherche parcourt les données locales et les informations imbriquées de vos modules.
        </p>
      </div>

      <div className="relative">
        {loading ? (
          <Loader2
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 animate-spin text-indigo-300"
          />
        ) : (
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
          />
        )}
        <input
          value={query}
          onChange={(event) => void run(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex((index) =>
                filteredResults.length
                  ? (index + 1) % filteredResults.length
                  : 0,
              );
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((index) =>
                filteredResults.length
                  ? (index - 1 + filteredResults.length) % filteredResults.length
                  : 0,
              );
            } else if (event.key === "Enter" && filteredResults[activeIndex]) {
              event.preventDefault();
              void openResult(filteredResults[activeIndex]);
            }
          }}
          placeholder="Rechercher une note, une tâche, un document, un contact…"
          className="h-14 w-full rounded-2xl border border-white/10 bg-white/[.04] pl-12 pr-4 text-sm text-slate-100 outline-none transition focus:border-indigo-400/60"
          aria-label="Recherche globale"
        />
      </div>

      <div className="grid gap-3 rounded-2xl border border-white/10 bg-white/[.02] p-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="space-y-1.5 text-xs text-slate-500">
          Module
          <select
            value={moduleFilter}
            onChange={(event) => {
              setModuleFilter(event.target.value);
              setActiveIndex(0);
            }}
            className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2.5 text-sm text-slate-200"
          >
            <option value="all">Tous les modules</option>
            {moduleOptions.map((id) => (
              <option key={id} value={id}>
                {MODULE_BY_ID.get(id)?.name ?? id}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-xs text-slate-500">
          Étiquette
          <select
            value={tagFilter}
            onChange={(event) => {
              setTagFilter(event.target.value);
              setActiveIndex(0);
            }}
            className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2.5 text-sm text-slate-200"
          >
            <option value="all">Toutes les étiquettes</option>
            {tagOptions.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1.5 text-xs text-slate-500">
          Depuis
          <input
            type="date"
            value={dateFrom}
            onChange={(event) => {
              setDateFrom(event.target.value);
              setActiveIndex(0);
            }}
            className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-slate-200"
          />
        </label>
        <label className="space-y-1.5 text-xs text-slate-500">
          Jusqu'au
          <input
            type="date"
            value={dateTo}
            onChange={(event) => {
              setDateTo(event.target.value);
              setActiveIndex(0);
            }}
            className="w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm text-slate-200"
          />
        </label>
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          {query.trim()
            ? `${filteredResults.length} résultat(s)`
            : "Saisissez au moins un terme pour lancer la recherche."}
        </p>
        {(moduleFilter !== "all" || tagFilter !== "all" || dateFrom || dateTo) && (
          <button
            onClick={() => {
              setModuleFilter("all");
              setTagFilter("all");
              setDateFrom("");
              setDateTo("");
              setActiveIndex(0);
            }}
            className="text-xs text-indigo-300 hover:text-indigo-200"
          >
            Effacer les filtres
          </button>
        )}
      </div>

      {groups.length === 0 && query.trim() && !loading && (
        <div className="rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
          <Search size={22} className="mx-auto mb-3 text-slate-600" />
          <p className="text-sm text-slate-300">Aucun résultat.</p>
          <p className="mt-1 text-xs text-slate-500">
            Essayez un autre terme ou retirez un filtre.
          </p>
        </div>
      )}

      <div className="space-y-6">
        {groups.map(([moduleId, items]) => (
          <section key={moduleId} className="space-y-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-200">
                {MODULE_BY_ID.get(moduleId)?.name ?? moduleId}
              </h2>
              <span className="rounded-full bg-white/[.05] px-2 py-0.5 text-[10px] text-slate-500">
                {items.length}
              </span>
            </div>
            <div className="grid gap-2">
              {items.map((result) => {
                const index = filteredResults.indexOf(result);
                const matched = normalizedQuery && normalize(result.label).includes(normalizedQuery);
                return (
                  <button
                    key={result.table + ":" + result.id}
                    onClick={() => void openResult(result)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${index === activeIndex ? "border-indigo-400/40 bg-indigo-400/[.06]" : "border-white/[.06] bg-white/[.02] hover:border-white/15"}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm text-slate-200">
                        {matched ? <mark className="rounded bg-indigo-400/20 px-1 text-indigo-100">{result.label}</mark> : result.label}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                        {dateFor(result.record) && (
                          <span className="inline-flex items-center gap-1">
                            <CalendarDays size={11} /> {displayDate(dateFor(result.record))}
                          </span>
                        )}
                        {tagsFor(result.record).map((tag) => (
                          <span key={tag} className="inline-flex items-center gap-1">
                            <Tag size={10} /> {tag}
                          </span>
                        ))}
                      </span>
                    </span>
                    <ArrowUpRight size={15} className="shrink-0 text-slate-500" />
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
