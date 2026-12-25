import { create } from "zustand";
import { db, type ModuleRecord } from "../lib/db";
import { subscribeChanges } from "../lib/broadcast";
import { MODULE_DEFINITIONS } from "../modules/catalog";

interface ModulesState {
  modules: ModuleRecord[];
  loaded: boolean;
  load: () => Promise<void>;
  update: (id: string, patch: Partial<ModuleRecord>) => Promise<void>;
}

let unsubscribeSync: (() => void) | null = null;
let reloadTimer: ReturnType<typeof setTimeout> | undefined;

export const useModulesStore = create<ModulesState>((set, get) => ({
  modules: [],
  loaded: false,
  load: async () => {
    const existing = await db.modules.toArray();
    const existingIds = new Set(existing.map((module) => module.id));
    const missing = MODULE_DEFINITIONS.filter(
      (definition) => !existingIds.has(definition.id),
    );

    if (missing.length > 0) {
      const firstInstall = existing.length === 0;
      const nextOrder = existing.reduce(
        (maximum, module) => Math.max(maximum, module.order),
        -1,
      );
      await db.modules.bulkAdd(
        missing.map((definition) => {
          const index = MODULE_DEFINITIONS.findIndex(
            (item) => item.id === definition.id,
          );
          return {
            id: definition.id,
            enabled: firstInstall && index < 12,
            order: firstInstall ? index : nextOrder + 1 + missing.indexOf(definition),
            size: "md",
            settings: {},
          };
        }),
      );
    }

    const modules = await db.modules.orderBy("order").toArray();
    set({ modules, loaded: true });

    if (!unsubscribeSync) {
      unsubscribeSync = subscribeChanges((change) => {
        if (change.table !== "modules") return;
        if (reloadTimer) clearTimeout(reloadTimer);
        reloadTimer = setTimeout(() => {
          reloadTimer = undefined;
          void get().load();
        }, 100);
      });
    }
  },
  update: async (id, patch) => {
    await db.modules.update(id, patch);
    set((state) => ({
      modules: state.modules.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  },
}));
