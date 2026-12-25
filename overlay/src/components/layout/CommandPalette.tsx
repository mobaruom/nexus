import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CornerDownLeft, Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { MODULE_REGISTRY } from "../../modules/registry";
import { useModulesStore } from "../../store/useModulesStore";
import { useAppStore } from "../../store/useAppStore";

type PaletteItem =
  | {
      id: string;
      label: string;
      description: string;
      type: "route";
      route: string;
      keywords?: string[];
    }
  | {
      id: string;
      label: string;
      description: string;
      type: "module";
      moduleId: string;
      category: string;
      keywords?: string[];
    };

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr");
}

export default function CommandPalette() {
  const navigate = useNavigate();
  const { setSearchOpen } = useAppStore();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items = useMemo<PaletteItem[]>(
    () => [
      {
        id: "dashboard",
        label: "Tableau de bord",
        description: "Revenir à votre espace actif",
        type: "route",
        route: "/",
        keywords: ["accueil", "modules"],
      },
      {
        id: "search",
        label: "Recherche globale",
        description: "Rechercher dans les données locales",
        type: "route",
        route: "/search",
        keywords: ["chercher", "trouver"],
      },
      {
        id: "settings",
        label: "Paramètres",
        description: "Personnaliser Nexus",
        type: "route",
        route: "/settings",
        keywords: ["configuration", "préférences"],
      },
      ...MODULE_REGISTRY.map((module) => ({
        id: module.id,
        label: module.name,
        description: module.description,
        type: "module" as const,
        moduleId: module.id,
        category: module.category,
        keywords: module.keywords,
      })),
    ],
    [],
  );

  const filtered = useMemo(() => {
    const needle = normalize(query.trim());
    if (!needle) return items.slice(0, 14);
    return items.filter((item) =>
      normalize(
        [item.label, item.description, item.id, ... (item.keywords ?? [])].join(
          " ",
        ),
      ).includes(needle),
    );
  }, [items, query]);

  const close = () => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    setSearchOpen(false);
  };

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      } else if (event.key === "Escape") {
        close();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (activeIndex >= filtered.length) setActiveIndex(0);
  }, [activeIndex, filtered.length]);

  const runItem = async (item: PaletteItem) => {
    if (item.type === "route") {
      navigate(item.route);
    } else {
      await useModulesStore.getState().load();
      const state = useModulesStore
        .getState()
        .modules.find((module) => module.id === item.moduleId);
      if (state && !state.enabled) {
        await useModulesStore.getState().update(item.moduleId, {
          enabled: true,
        });
      }
      navigate(`/module/${item.moduleId}`);
    }
    close();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/70 px-4 pt-[12vh] backdrop-blur-sm"
      role="presentation"
      onMouseDown={close}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Palette de commandes Nexus"
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#111821] shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4">
          <Search size={18} className="shrink-0 text-slate-500" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((index) =>
                  filtered.length ? (index + 1) % filtered.length : 0,
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((index) =>
                  filtered.length
                    ? (index - 1 + filtered.length) % filtered.length
                    : 0,
                );
              } else if (event.key === "Enter" && filtered[activeIndex]) {
                event.preventDefault();
                void runItem(filtered[activeIndex]);
              }
            }}
            placeholder="Rechercher un module ou une action…"
            className="h-14 min-w-0 flex-1 bg-transparent text-sm text-slate-100 outline-none placeholder:text-slate-500"
            aria-label="Rechercher une commande"
            aria-controls="nexus-command-results"
            aria-activedescendant={
              filtered[activeIndex]
                ? `nexus-command-${filtered[activeIndex].id}`
                : undefined
            }
          />
          <button
            onClick={close}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-white"
            aria-label="Fermer la palette"
          >
            <X size={16} />
          </button>
        </div>

        <div
          id="nexus-command-results"
          role="listbox"
          aria-label="Commandes disponibles"
          className="max-h-[55vh] overflow-y-auto p-2"
        >
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-slate-500">
              Aucun module ou raccourci trouvé.
            </p>
          ) : (
            filtered.map((item, index) => (
              <button
                id={`nexus-command-${item.id}`}
                key={item.id}
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => void runItem(item)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${index === activeIndex ? "bg-indigo-400/10 text-white" : "text-slate-300 hover:bg-white/[.04]"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{item.label}</span>
                  <span className="mt-0.5 block truncate text-xs text-slate-500">
                    {item.description}
                  </span>
                </span>
                <span className="shrink-0 text-[10px] uppercase tracking-wide text-slate-600">
                  {item.type === "module" ? item.category : "Navigation"}
                </span>
                {index === activeIndex && (
                  <CornerDownLeft size={14} className="shrink-0 text-indigo-300" />
                )}
              </button>
            ))
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-4 border-t border-white/10 px-4 py-3 text-[10px] text-slate-500">
          <span className="inline-flex items-center gap-1"><ArrowUp size={11} /><ArrowDown size={11} /> Naviguer</span>
          <span className="inline-flex items-center gap-1"><CornerDownLeft size={11} /> Ouvrir</span>
          <span>Échap · Fermer</span>
          <span className="ml-auto">⌘ K / Ctrl K</span>
        </footer>
      </section>
    </div>
  );
}
