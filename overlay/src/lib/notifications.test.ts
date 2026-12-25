// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "./db";
import {
  clearNotices,
  listNotices,
  markAllNoticesRead,
  markNoticeRead,
  notify,
} from "./notifications";

beforeEach(async () => {
  await db.delete();
  await db.open();
});

afterEach(async () => {
  await db.delete();
});

describe("Nexus local notifications", () => {
  it("persists notices and dispatches a toast event", async () => {
    const listener = vi.fn();
    window.addEventListener("nexus:notice", listener);
    const notice = await notify("Le minuteur est terminé.", "success");
    window.removeEventListener("nexus:notice", listener);

    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.calls[0][0]).toMatchObject({
      detail: notice,
    });
    expect(await listNotices()).toEqual([notice]);
  });

  it("marks one notice and all notices as read", async () => {
    const first = await notify("Premier rappel");
    const second = await notify("Deuxième rappel");
    await markNoticeRead(first.id);
    expect((await listNotices()).find((item) => item.id === first.id)?.read).toBe(true);
    await markAllNoticesRead();
    expect((await listNotices()).every((item) => item.read)).toBe(true);
    expect((await listNotices()).some((item) => item.id === second.id)).toBe(true);
  });

  it("clears the local notification history", async () => {
    await notify("À supprimer");
    await clearNotices();
    expect(await listNotices()).toEqual([]);
  });
});
