import { db } from "./db";

export interface BroadcastChange {
  table: string;
  id: string;
  at: number;
}

const channel =
  typeof BroadcastChannel !== "undefined"
    ? new BroadcastChannel("nexus-sync")
    : null;

(channel as (BroadcastChannel & { unref?: () => void }) | null)?.unref?.();

function keyOf(primaryKey: unknown, row?: unknown): string {
  const value = row as { id?: unknown; key?: unknown } | undefined;
  return String(primaryKey ?? value?.id ?? value?.key ?? "");
}

type SaveState = "saving" | "saved" | "error";
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function dispatchSaveState(status: SaveState) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("nexus:save-status", { detail: { status } }),
    );
  }
}

function markSaving() {
  dispatchSaveState("saving");
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = undefined;
    dispatchSaveState("saved");
  }, 750);
}

// Dexie 2+ removed the db.on("error") event. Observe genuinely unhandled
// promise rejections instead of subscribing to a non-existent Dexie event.
if (typeof window !== "undefined") {
  window.addEventListener("unhandledrejection", () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = undefined;
    dispatchSaveState("error");
  });
}

export function broadcastChange(table: string, id: string) {
  channel?.postMessage({ table, id, at: Date.now() } satisfies BroadcastChange);
}

export function subscribeChanges(
  callback: (value: BroadcastChange) => void,
) {
  if (!channel) return () => undefined;
  const handler = (event: MessageEvent<BroadcastChange>) => {
    const value = event.data;
    if (
      !value ||
      typeof value.table !== "string" ||
      typeof value.id !== "string" ||
      typeof value.at !== "number"
    ) {
      return;
    }
    callback(value);
  };
  channel.addEventListener("message", handler);
  return () => channel.removeEventListener("message", handler);
}

for (const table of db.tables) {
  const tableName = table.name;
  table.hook("creating").subscribe((primaryKey, row) => {
    markSaving();
    broadcastChange(tableName, keyOf(primaryKey, row));
  });
  table.hook("updating").subscribe((_changes, primaryKey) => {
    markSaving();
    broadcastChange(tableName, String(primaryKey));
  });
  table.hook("deleting").subscribe((primaryKey, row) => {
    markSaving();
    broadcastChange(tableName, keyOf(primaryKey, row));
  });
}
