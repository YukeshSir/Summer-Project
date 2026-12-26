import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

// ---------------------------------------------------------------------------
// Notification bell for the dashboards (customer and contractor).
//   GET   /projects/notifications            -> { data, unreadCount }
//   PATCH /projects/notifications/:id/read
//   POST  /projects/notifications/read-all
//   DELETE /projects/notifications/:id       (read notifications only)
//   DELETE /projects/notifications/read      (clears every read notification)
// Polls every 30 seconds, so a new notification appears without a page reload.
//
//   <NotificationCenter
//     onOpen={(notification) => ...}  // called when a notification is clicked
//     onNew={() => ...}               // optional: called when a NEW one arrives
//   />
// ---------------------------------------------------------------------------

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:9005";
const POLL_MS = 30000;

function authHeaders() {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function timeAgo(value) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (Number.isNaN(minutes) || minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return new Date(value).toLocaleDateString();
}

export default function NotificationCenter({ onOpen, onNew }) {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const knownIds = useRef(null); // ids from the previous poll; null until the first load
  const onNewRef = useRef(onNew);
  onNewRef.current = onNew;

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/projects/notifications`, { headers: authHeaders() });
      if (!res.ok) return;
      const body = await res.json();
      const list = body.data || [];

      // Something new arrived since the last poll: let the page refresh its own data.
      if (knownIds.current && list.some((n) => !knownIds.current.has(n._id))) {
        onNewRef.current?.();
      }
      knownIds.current = new Set(list.map((n) => n._id));

      setItems(list);
      setUnread(body.unreadCount ?? list.filter((n) => !n.read).length);
    } catch {
      /* network hiccup: the next poll will retry */
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleClick(n) {
    setOpen(false);
    if (!n.read) {
      // Optimistic, so the badge drops straight away.
      setItems((prev) => prev.map((x) => (x._id === n._id ? { ...x, read: true } : x)));
      setUnread((c) => Math.max(0, c - 1));
      fetch(`${API_BASE}/projects/notifications/${n._id}/read`, {
        method: "PATCH",
        headers: authHeaders(),
      }).catch(() => {});
    }
    onOpen?.(n);
  }

  async function markAllRead() {
    setItems((prev) => prev.map((x) => ({ ...x, read: true })));
    setUnread(0);
    fetch(`${API_BASE}/projects/notifications/read-all`, {
      method: "POST",
      headers: authHeaders(),
    }).catch(() => {});
  }

  // Delete one read notification. It disappears straight away; if the server says no,
  // the list is reloaded so it matches reality again.
  async function removeOne(n) {
    setItems((prev) => prev.filter((x) => x._id !== n._id));
    try {
      const res = await fetch(`${API_BASE}/projects/notifications/${n._id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!res.ok) load();
    } catch {
      load();
    }
  }

  async function clearRead() {
    setItems((prev) => prev.filter((x) => !x.read));
    try {
      const res = await fetch(`${API_BASE}/projects/notifications/read`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (!res.ok) load();
    } catch {
      load();
    }
  }

  const hasRead = items.some((n) => n.read);

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) load();
        }}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative w-9 h-9 flex items-center justify-center rounded-full text-[#777A72] hover:bg-[#E8E5DC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#244C3B]"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#D97745] text-white text-[10px] font-bold flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-md bg-white border border-[#E5E2DA] shadow-sm z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E2DA]">
            <p className="text-[13px] font-bold text-[#303A34]">Notifications</p>
            <div className="flex items-center gap-3">
              {unread > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#244C3B] hover:underline"
                >
                  <CheckCheck size={13} />
                  Mark all read
                </button>
              )}
              {hasRead && (
                <button
                  type="button"
                  onClick={clearRead}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#777A72] hover:text-red-600"
                >
                  <Trash2 size={13} />
                  Clear read
                </button>
              )}
            </div>
          </div>

          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-[12.5px] text-[#777A72]">
              Nothing yet. You&rsquo;ll see updates about your projects here.
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto divide-y divide-[#E5E2DA]">
              {items.map((n) => (
                <li
                  key={n._id}
                  className={`flex items-start hover:bg-[#F7F5F0] ${n.read ? "" : "bg-[#F7F5F0]/60"}`}
                >
                  <button
                    type="button"
                    onClick={() => handleClick(n)}
                    className="flex-1 min-w-0 text-left pl-4 pr-2 py-3 flex gap-3"
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        n.read ? "bg-transparent" : "bg-[#D97745]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-[#303A34]">{n.title}</span>
                      {n.message && (
                        <span className="block text-[12.5px] text-[#777A72] mt-0.5 line-clamp-3">
                          {n.message}
                        </span>
                      )}
                      <span className="block text-[11px] text-[#777A72] mt-1">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>

                  {/* Only a notification that has been read can be deleted */}
                  {n.read && (
                    <button
                      type="button"
                      onClick={() => removeOne(n)}
                      aria-label="Delete notification"
                      title="Delete"
                      className="mt-2.5 mr-3 w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[#777A72] hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}