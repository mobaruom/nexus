import { useEffect, useRef, useState } from "react";
import { Bell, Check, Menu, Search, Trash2, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import { subscribeChanges } from "../../lib/broadcast";
import {
  clearNotices,
  listNotices,
  markNoticeRead,
  markAllNoticesRead,
  type Notice,
} from "../../lib/notifications";

function formatNoticeTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });
}

const noticeTone: Record<Notice["kind"], string> = {
  success: "border-emerald-400/30 bg-emerald-400/10",
  error: "border-rose-400/30 bg-rose-400/10",
  warning: "border-amber-400/30 bg-amber-400/10",
  info: "border-sky-400/30 bg-sky-400/10",
};

export default function Topbar() {
  const { setSidebarOpen, setSearchOpen } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [toasts, setToasts] = useState<Notice[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const timers = useRef<Map<string, number>>(new Map());

  const title =
    location.pathname === "/"
      ? "Tableau de bord"
      : location.pathname.startsWith("/search")
        ? "Recherche"
        : location.pathname.startsWith("/settings")
          ? "Paramètres"
          : "Espace de travail";

  const unreadCount = notices.filter((notice) => !notice.read).length;

  useEffect(() => {
    let alive = true;
    const timerMap = timers.current;
    void listNotices().then((items) => {
      if (alive) setNotices(items);
    });

    const onNotice = (event: Event) => {
      const notice = (event as CustomEvent<Notice>).detail;
      if (!notice?.id) return;
      setNotices((current) => [
        notice,
        ...current.filter((item) => item.id !== notice.id),
      ].slice(0, 50));
      setToasts((current) => [notice, ...current].slice(0, 4));
      const timer = window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== notice.id));
        timerMap.delete(notice.id);
      }, 5000);
      timerMap.set(notice.id, timer);
    };

    window.addEventListener("nexus:notice", onNotice);
    const unsubscribe = subscribeChanges((change) => {
      if (change.table === "settings" && change.id === "nexus:notifications") {
        void listNotices().then((items) => {
          if (alive) setNotices(items);
        });
      }
    });
    return () => {
      alive = false;
      unsubscribe();
      window.removeEventListener("nexus:notice", onNotice);
      timerMap.forEach((timer) => window.clearTimeout(timer));
      timerMap.clear();
    };
  }, []);

  useEffect(() => {
    if (!notificationsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNotificationsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [notificationsOpen]);

  const markRead = async (notice: Notice) => {
    if (notice.read) return;
    await markNoticeRead(notice.id);
    setNotices((current) =>
      current.map((item) =>
        item.id === notice.id ? { ...item, read: true } : item,
      ),
    );
  };

  const markAllRead = async () => {
    await markAllNoticesRead();
    setNotices((current) => current.map((notice) => ({ ...notice, read: true })));
  };

  const clearAll = async () => {
    await clearNotices();
    setNotices([]);
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/[.06] bg-[#0b0f14]/75 px-5 backdrop-blur-xl md:px-8">
        <div className="flex items-center gap-3">
          <button
            className="text-slate-400 lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Ouvrir le menu"
          >
            <Menu />
          </button>
          <span className="text-sm font-medium text-slate-200">{title}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setSearchOpen(true);
              navigate("/search");
            }}
            className="flex items-center gap-2 rounded-xl border border-white/[.08] bg-white/[.03] px-3 py-2 text-xs text-slate-400 hover:bg-white/[.06]"
            aria-label="Ouvrir la recherche"
          >
            <Search size={14} />
            <span className="hidden sm:inline">Rechercher</span>
            <kbd className="ml-3 rounded border border-white/10 px-1.5 py-0.5">
              ⌘ K
            </kbd>
          </button>

          <div className="relative">
            <button
              className="relative rounded-xl p-2 text-slate-400 hover:bg-white/5"
              aria-label={unreadCount ? `Notifications, ${unreadCount} non lues` : "Notifications"}
              aria-expanded={notificationsOpen}
              aria-controls="nexus-notification-center"
              onClick={() => setNotificationsOpen((open) => !open)}
            >
              <Bell size={17} />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-400 px-1 text-[9px] font-bold text-slate-950">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <section
                id="nexus-notification-center"
                role="dialog"
                aria-label="Centre de notifications"
                className="absolute right-0 top-12 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/10 bg-[#111821] shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">Notifications</h2>
                    <p className="text-[11px] text-slate-500">
                      {unreadCount} non lue{unreadCount > 1 ? "s" : ""}
                    </p>
                  </div>
                  <button
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-white/5 hover:text-slate-200"
                    onClick={() => setNotificationsOpen(false)}
                    aria-label="Fermer les notifications"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="flex items-center justify-between px-4 py-2">
                  <button
                    className="text-[11px] text-sky-300 hover:text-sky-200 disabled:text-slate-600"
                    onClick={() => void markAllRead()}
                    disabled={unreadCount === 0}
                  >
                    Tout marquer comme lu
                  </button>
                  <button
                    className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-300 disabled:text-slate-700"
                    onClick={() => void clearAll()}
                    disabled={notices.length === 0}
                  >
                    <Trash2 size={12} /> Effacer
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {notices.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs text-slate-500">
                      Aucune notification pour le moment.
                    </p>
                  ) : (
                    notices.map((notice) => (
                      <button
                        key={notice.id}
                        className={`flex w-full gap-3 border-t border-white/[.05] px-4 py-3 text-left transition hover:bg-white/[.03] ${notice.read ? "opacity-60" : ""}`}
                        onClick={() => void markRead(notice)}
                      >
                        <span className={`mt-0.5 h-2 w-2 shrink-0 rounded-full ${notice.read ? "bg-slate-600" : "bg-sky-400"}`} />
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs leading-5 text-slate-200">{notice.message}</span>
                          <span className="mt-1 block text-[10px] text-slate-500">{formatNoticeTime(notice.createdAt)}</span>
                        </span>
                        {notice.read && <Check size={13} className="mt-1 text-emerald-400" />}
                      </button>
                    ))
                  )}
                </div>
              </section>
            )}
          </div>
        </div>
      </header>

      <div className="pointer-events-none fixed right-4 top-20 z-[70] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2" aria-live="polite" aria-atomic="false">
        {toasts.map((notice) => (
          <div
            key={notice.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3 shadow-xl backdrop-blur-xl ${noticeTone[notice.kind]}`}
            role="status"
          >
            <p className="min-w-0 flex-1 text-xs leading-5 text-slate-100">{notice.message}</p>
            <button
              className="rounded p-0.5 text-slate-400 hover:text-white"
              aria-label="Fermer la notification"
              onClick={() => {
                const timer = timers.current.get(notice.id);
                if (timer) window.clearTimeout(timer);
                timers.current.delete(notice.id);
                setToasts((current) => current.filter((item) => item.id !== notice.id));
              }}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
