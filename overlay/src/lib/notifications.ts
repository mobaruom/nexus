import { db } from "./db";

export type NoticeKind = "success" | "error" | "info" | "warning";

export interface Notice {
  id: string;
  message: string;
  kind: NoticeKind;
  createdAt: string;
  read: boolean;
}

const STORAGE_KEY = "nexus:notifications";
const MAX_NOTICES = 50;

function createId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export async function listNotices(): Promise<Notice[]> {
  const row = await db.settings.get(STORAGE_KEY);
  return Array.isArray(row?.value) ? (row.value as Notice[]) : [];
}

export async function notify(
  message: string,
  kind: NoticeKind = "info",
): Promise<Notice> {
  const notice: Notice = {
    id: createId(),
    message,
    kind,
    createdAt: new Date().toISOString(),
    read: false,
  };

  try {
    const current = await listNotices();
    await db.settings.put({
      key: STORAGE_KEY,
      value: [notice, ...current].slice(0, MAX_NOTICES),
    });
  } catch {
    // A visible toast should still work when local storage is unavailable.
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<Notice>("nexus:notice", { detail: notice }),
    );
  }
  return notice;
}

export async function markNoticeRead(id: string): Promise<void> {
  const current = await listNotices();
  await db.settings.put({
    key: STORAGE_KEY,
    value: current.map((notice) =>
      notice.id === id ? { ...notice, read: true } : notice,
    ),
  });
}

export async function markAllNoticesRead(): Promise<void> {
  const current = await listNotices();
  await db.settings.put({
    key: STORAGE_KEY,
    value: current.map((notice) => ({ ...notice, read: true })),
  });
}

export async function clearNotices(): Promise<void> {
  await db.settings.delete(STORAGE_KEY);
}
