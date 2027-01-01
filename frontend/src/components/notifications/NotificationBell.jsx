import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Bell,
  BellRing,
  CheckCheck,
  ClipboardCheck,
  MessageCircle,
  UsersRound,
  CalendarClock,
  ArrowRightLeft,
  Trash2,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import { timeAgo } from "@/lib/Timeago";

const notificationIcons = {
  task_assigned: ClipboardCheck,
  member_added: UsersRound,
  comment_added: MessageCircle,
  due_tomorrow: CalendarClock,
  status_changed: ArrowRightLeft,
};

const getNotificationGroups = (notifications) => {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  const daysSinceMonday = (weekStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - daysSinceMonday);

  const groups = [
    { title: "Today", items: [] },
    { title: "This week", items: [] },
    { title: "Earlier", items: [] },
  ];

  for (const notification of notifications) {
    const createdAt = new Date(notification.createdAt);
    const groupIndex = createdAt >= todayStart ? 0 : createdAt >= weekStart ? 1 : 2;
    groups[groupIndex].items.push(notification);
  }
  return groups.filter((group) => group.items.length > 0);
};

const renderNotificationMessage = (message) =>
  (message || "").split(/"([^"]+)"/g).map((part, index) =>
    index % 2 === 1 ? (
      <strong key={index} className="font-semibold text-gray-900 dark:text-slate-100">
        {part}
      </strong>
    ) : (
      part
    ),
  );

export default function NotificationBell({ onNavigate }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState(null);
  const nextCursorRef = useRef(null);
  const containerRef = useRef(null);
  const panelRef = useRef(null);
  const mutationRef = useRef(false);
  const [mutating, setMutating] = useState(false);
  const [panelPosition, setPanelPosition] = useState({
    top: 8,
    left: 264,
    maxHeight: 480,
    mobile: false,
  });
  const closeButtonRef = useRef(null);

  const updatePanelPosition = useCallback(() => {
    const button = containerRef.current?.getBoundingClientRect();
    if (!button) return;
    const mobile = window.matchMedia("(max-width: 639px)").matches;
    if (mobile) {
      setPanelPosition({
        top: 0,
        left: 0,
        maxHeight: Math.min(480, Math.round(window.innerHeight * 0.8)),
        mobile: true,
      });
      return;
    }

    const width = Math.min(380, window.innerWidth - 32);
    const maxHeight = Math.min(480, window.innerHeight - 16);
    const left = Math.min(button.right + 8, window.innerWidth - width - 8);
    const top = Math.max(8, Math.min(button.top, window.innerHeight - maxHeight - 8));
    setPanelPosition({
      top: Math.max(8, top),
      left: Math.max(8, left),
      maxHeight,
      mobile: false,
    });
  }, []);

  const fetchNotifications = useCallback(async () => {
    const res = await api.get("/notification");
    setLoading(false);
    if (res.success) {
      setNotifications(res.data?.notifications || []);
      setUnreadCount(res.data?.unreadCount || 0);
      nextCursorRef.current = res.data?.nextCursor || null;
      setNextCursor(nextCursorRef.current);
      setError("");
    } else {
      setError(res.message || "Failed to load notifications");
    }
  }, []);

  const loadMoreNotifications = async () => {
    if (!nextCursorRef.current || loadingMore) return;
    setLoadingMore(true);
    const params = new URLSearchParams({ cursor: nextCursorRef.current });
    const res = await api.get(`/notification?${params}`);
    setLoadingMore(false);
    if (!res.success) {
      setError(res.message || "Failed to load more notifications");
      return;
    }
    setNotifications((current) => [...current, ...(res.data?.notifications || [])]);
    nextCursorRef.current = res.data?.nextCursor || null;
    setNextCursor(nextCursorRef.current);
    setUnreadCount(res.data?.unreadCount || 0);
    setError("");
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60_000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutsideClick = (event) => {
      if (!containerRef.current?.contains(event.target) && !panelRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        containerRef.current?.focus();
      } else if (event.key === "Tab" && panelPosition.mobile) {
        const focusable = panelRef.current?.querySelectorAll(
          'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable?.length) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", updatePanelPosition);
    window.addEventListener("scroll", updatePanelPosition, true);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", updatePanelPosition);
      window.removeEventListener("scroll", updatePanelPosition, true);
    };
  }, [open, updatePanelPosition]);

  useEffect(() => {
    if (!open || !panelPosition.mobile) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, panelPosition.mobile]);

  useLayoutEffect(() => {
    if (open) {
      updatePanelPosition();
      closeButtonRef.current?.focus();
    }
  }, [open, updatePanelPosition]);

  const handleNotificationClick = async (notification) => {
    if (!notification.isRead) {
      const previousNotifications = notifications;
      const previousUnreadCount = unreadCount;
      setNotifications((current) =>
        current.map((item) => (item._id === notification._id ? { ...item, isRead: true } : item)),
      );
      setUnreadCount((count) => Math.max(0, count - 1));
      const res = await api.put(`/notification/${notification._id}/read`, {});
      if (!res.success) {
        setNotifications(previousNotifications);
        setUnreadCount(previousUnreadCount);
        toast.error(res.message || "Could not mark notification as read");
      }
    }
    setOpen(false);
    onNavigate?.();
    navigate(notification.link);
  };

  const handleMarkAllRead = async () => {
    if (mutationRef.current || unreadCount === 0) return;
    mutationRef.current = true;
    setMutating(true);
    const previousNotifications = notifications;
    const previousUnreadCount = unreadCount;
    setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    try {
      const res = await api.put("/notification/read-all", {});
      if (!res.success) {
        setNotifications(previousNotifications);
        setUnreadCount(previousUnreadCount);
        toast.error(res.message || "Could not mark notifications as read");
        return;
      }
      toast.success("Notifications marked as read.");
    } finally {
      mutationRef.current = false;
      setMutating(false);
    }
  };

  const deleteNotification = async (notification) => {
    if (mutationRef.current) return;
    mutationRef.current = true;
    setMutating(true);
    const previousNotifications = notifications;
    const previousUnreadCount = unreadCount;
    setNotifications((current) => current.filter((item) => item._id !== notification._id));
    if (!notification.isRead) setUnreadCount((count) => Math.max(0, count - 1));

    try {
      const response = await api.delete(`/notifications/${notification._id}`);
      if (!response.success) {
        setNotifications(previousNotifications);
        setUnreadCount(previousUnreadCount);
        toast.error(response.message || "Could not delete notification.");
        return;
      }
      toast.success("Notification deleted.");
    } finally {
      mutationRef.current = false;
      setMutating(false);
    }
  };

  const clearAllNotifications = async () => {
    if (notifications.length === 0) return;
    if (!window.confirm("Clear all notifications? This can't be undone.")) return;
    if (mutationRef.current) return;
    mutationRef.current = true;
    setMutating(true);

    const previousNotifications = notifications;
    const previousUnreadCount = unreadCount;
    const previousCursor = nextCursorRef.current;
    setNotifications([]);
    setUnreadCount(0);
    nextCursorRef.current = null;
    setNextCursor(null);

    try {
      const response = await api.delete("/notifications");
      if (!response.success) {
        setNotifications(previousNotifications);
        setUnreadCount(previousUnreadCount);
        nextCursorRef.current = previousCursor;
        setNextCursor(previousCursor);
        toast.error(response.message || "Could not clear notifications.");
        return;
      }
      toast.success("All notifications cleared.");
    } finally {
      mutationRef.current = false;
      setMutating(false);
    }
  };

  const notificationGroups = useMemo(() => getNotificationGroups(notifications), [notifications]);
  const panelHeight = Math.min(
    panelPosition.maxHeight,
    Math.max(200, 104 + notifications.length * 76 + notificationGroups.length * 28 + (nextCursor ? 58 : 0)),
  );

  return (
    <div>
      <button
        ref={containerRef}
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="notification-panel"
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            updatePanelPosition();
            setOpen(true);
            fetchNotifications();
          }
        }}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
      >
        <span className="relative">
          <Bell aria-hidden="true" size={18} />
          {unreadCount > 0 && (
            <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-error-600 px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </span>
        <span>Notifications</span>
      </button>

      {open &&
        createPortal(
          <>
            {panelPosition.mobile && (
              <button
                type="button"
                aria-label="Close notifications"
                onClick={() => setOpen(false)}
                className="fixed inset-0 z-[99] bg-gray-950/40"
              />
            )}
            <section
              ref={panelRef}
              id="notification-panel"
              role="dialog"
              aria-modal={panelPosition.mobile}
              aria-label="Notifications"
              tabIndex={-1}
              className={`fixed z-[100] flex flex-col overflow-hidden border border-gray-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 ${
                panelPosition.mobile ? "inset-x-0 bottom-0 w-full rounded-t-2xl border-b-0" : "rounded-xl"
              }`}
              style={
                panelPosition.mobile
                  ? { height: panelHeight, maxHeight: panelPosition.maxHeight }
                  : {
                      top: panelPosition.top,
                      left: panelPosition.left,
                      width: Math.min(380, window.innerWidth - 32),
                      height: panelHeight,
                      maxHeight: panelPosition.maxHeight,
                    }
              }
            >
              <header className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 dark:border-slate-700">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-slate-100">
                  Notifications
                  <div className="rounded-full flex gap-3 bg-primary-50 px-3 py-0.5 text-xs font-medium text-primary-700 dark:bg-slate-700 dark:text-blue-200">
                    <span>{unreadCount}</span> <span>unread</span>
                  </div>
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={clearAllNotifications}
                    disabled={notifications.length === 0 || mutating}
                    aria-label="Clear all notifications"
                    className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-error-600 hover:text-error-700 disabled:cursor-not-allowed disabled:opacity-50 dark:text-red-300 dark:hover:text-red-200"
                  >
                    <Trash2 aria-hidden="true" size={14} />
                    <span>Clear all</span>
                  </button>
                  <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close notifications"
                    className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    <X aria-hidden="true" size={17} />
                  </button>
                </div>
              </header>

              {loading ? (
                <p className="p-5 text-sm text-gray-500 dark:text-slate-400">Loading notifications...</p>
              ) : error && notifications.length === 0 ? (
                <div className="p-5">
                  <p role="alert" className="mb-2 text-sm text-error-700 dark:text-red-300">
                    {error}
                  </p>
                  <button type="button" onClick={fetchNotifications} className="btn-secondary text-sm">
                    Retry
                  </button>
                </div>
              ) : notifications.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-8 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-50 text-primary-600 dark:bg-slate-800 dark:text-blue-300">
                    <BellRing size={21} aria-hidden="true" />
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-gray-900 dark:text-slate-100">You're all caught up</h3>
                  <p className="mt-1 max-w-xs text-sm text-gray-500 dark:text-slate-400">
                    New task assignments, comments, and project updates will appear here.
                  </p>
                </div>
              ) : (
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                  {notificationGroups.map((group) => (
                    <section key={group.title} aria-label={group.title}>
                      <div className="flex justify-between sticky top-0 z-10 border-b border-gray-100 bg-white/95 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-gray-500 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-400">
                        {" "}
                        <h3>{group.title}</h3>
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          disabled={unreadCount === 0 || mutating}
                          className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-primary-700 hover:text-primary-800 disabled:cursor-not-allowed disabled:opacity-50 dark:text-blue-300 dark:hover:text-blue-200"
                        >
                          <CheckCheck aria-hidden="true" size={14} />
                          <span className="hidden sm:inline">Mark all read</span>
                          <span className="sm:hidden">Read all</span>
                        </button>
                      </div>
                      <ul className="divide-y divide-gray-100 dark:divide-slate-800">
                        {group.items.map((notification) => {
                          const Icon = notificationIcons[notification.type] || Bell;
                          return (
                            <li
                              key={notification._id}
                              className={`group relative ${
                                notification.isRead ? "" : "bg-primary-50 dark:bg-slate-800/80"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleNotificationClick(notification)}
                                aria-label={`${notification.message}${notification.isRead ? "" : ", unread"}. ${timeAgo(notification.createdAt)}`}
                                className="flex w-full items-start gap-3 px-4 py-3 pr-12 text-left transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary-500 dark:hover:bg-slate-800"
                              >
                                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-primary-700 ring-1 ring-gray-200 dark:bg-slate-700 dark:text-blue-200 dark:ring-slate-600">
                                  <Icon size={17} aria-hidden="true" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block text-sm leading-5 text-gray-700 dark:text-slate-300">
                                    {renderNotificationMessage(notification.message)}
                                  </span>
                                  <time
                                    className="mt-1 block text-xs text-gray-500 dark:text-slate-400"
                                    dateTime={notification.createdAt}
                                  >
                                    {timeAgo(notification.createdAt)}
                                  </time>
                                </span>
                                {!notification.isRead && (
                                  <span
                                    aria-label="Unread"
                                    className="absolute right-4 top-5 h-2 w-2 rounded-full bg-blue-600"
                                  />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  deleteNotification(notification);
                                }}
                                disabled={mutating}
                                aria-label={`Delete notification: ${notification.message}`}
                                title="Delete notification"
                                className="absolute right-2 top-2 rounded-md p-1.5 text-gray-400 opacity-100 transition hover:bg-gray-200 hover:text-gray-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                              >
                                <X size={15} aria-hidden="true" />
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
              {error && notifications.length > 0 && (
                <p
                  role="alert"
                  className="border-t border-gray-100 px-4 py-2 text-sm text-error-700 dark:border-slate-700 dark:text-red-300"
                >
                  {error}
                </p>
              )}
              {nextCursor && notifications.length > 0 && (
                <div className="border-t border-gray-100 p-3 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={loadMoreNotifications}
                    disabled={loadingMore || mutating}
                    className="btn-secondary w-full text-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {loadingMore ? "Loading..." : "Load more"}
                  </button>
                </div>
              )}
            </section>
          </>,
          document.body,
        )}
    </div>
  );
}
