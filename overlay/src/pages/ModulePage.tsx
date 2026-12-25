import { useEffect, useState } from "react";
import { ArrowLeft, Maximize2 } from "lucide-react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { MODULE_BY_ID } from "../modules/registry";
import { useModulesStore } from "../store/useModulesStore";

export default function ModulePage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const manifest = MODULE_BY_ID.get(id);
  const [readyForId, setReadyForId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      await useModulesStore.getState().load();
      const state = useModulesStore
        .getState()
        .modules.find((module) => module.id === id);
      if (state && !state.enabled) {
        await useModulesStore.getState().update(id, { enabled: true });
      }
      if (alive) setReadyForId(id);
    })().catch(() => {
      if (alive) setReadyForId(id);
    });
    return () => {
      alive = false;
    };
  }, [id]);

  if (!manifest) return <Navigate to="/" replace />;

  const ready = readyForId === id;
  const Component = manifest.component;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={() => navigate("/")}
            className="rounded-xl border border-white/10 p-2 text-slate-400 transition hover:bg-white/5 hover:text-white"
            aria-label="Retour au tableau de bord"
          >
            <ArrowLeft size={17} />
          </button>
          <div className="min-w-0">
            <p className="text-xs text-indigo-300">{manifest.category}</p>
            <h1 className="truncate text-2xl font-semibold text-slate-100">
              {manifest.name}
            </h1>
            <p className="mt-1 text-sm text-slate-500">{manifest.description}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs text-slate-400">
          <Maximize2 size={13} /> Pleine page
        </span>
      </div>

      <section className="min-w-0 rounded-2xl border border-white/10 bg-white/[.025] p-4 md:p-6">
        {ready ? (
          <Component moduleId={id} />
        ) : (
          <p className="py-12 text-center text-sm text-slate-500">
            Préparation du module…
          </p>
        )}
      </section>
    </div>
  );
}
