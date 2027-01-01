import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { timeAgo } from "@/lib/Timeago";
import EmptyState from "@/components/ui/EmptyState";
import { Activity as ActivityIcon } from "lucide-react";

const statusLabel = (status) => (status || "").replaceAll("_", " ");

function describeActivity(item) {
  const actor = item.actor?.fullname || item.actor?.username || "A team member";
  const taskTitle = item.meta?.title || item.task?.title || "a task";

  switch (item.action) {
    case "task_created":
      return `${actor} created ${taskTitle}`;
    case "task_updated":
      return `${actor} updated ${taskTitle}`;
    case "status_changed":
      return `${actor} moved ${taskTitle} from ${statusLabel(item.meta?.from)} to ${statusLabel(item.meta?.to)}`;
    case "task_assigned":
      return `${actor} assigned ${taskTitle} to ${item.meta?.to || "a team member"}`;
    case "task_deleted":
      return `${actor} deleted ${taskTitle}`;
    case "member_added":
      return `${actor} added ${item.meta?.member || "a member"} to the project`;
    case "member_removed":
      return `${actor} removed ${item.meta?.member || "a member"} from the project`;
    case "comment_added":
      return `${actor} commented on ${taskTitle}`;
    default:
      return `${actor} updated the project`;
  }
}

export default function ActivityFeed({ projectId, taskId, compact = false }) {
  const pageSize = compact ? 5 : 30;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const cursor = useRef(null);

  const loadActivities = useCallback(
    async ({ append = false } = {}) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError("");

      const params = new URLSearchParams({ limit: String(pageSize) });
      if (taskId) params.set("taskId", taskId);
      if (append && cursor.current) params.set("cursor", cursor.current);
      const res = await api.get(`/activity/${projectId}?${params}`);

      if (append) setLoadingMore(false);
      else setLoading(false);
      if (!res.success) {
        setError(res.message || "Failed to load activity");
        return;
      }

      const nextItems = res.data?.items || [];
      cursor.current = res.data?.nextCursor || null;
      setItems((current) => (append ? [...current, ...nextItems] : nextItems));
      setHasMore(Boolean(cursor.current));
    },
    [pageSize, projectId, taskId],
  );

  useEffect(() => {
    setItems([]);
    cursor.current = null;
    loadActivities();
  }, [loadActivities]);

  if (loading) return <p className="py-4 text-sm text-gray-500">Loading activity...</p>;
  if (error && items.length === 0) {
    return (
      <div role="alert" className="space-y-2 py-3">
        <p className="text-sm text-error-700">{error}</p>
        <button type="button" onClick={() => loadActivities()} className="btn-secondary text-sm">
          Retry
        </button>
      </div>
    );
  }
  if (items.length === 0) {
    return <EmptyState icon={ActivityIcon} title="No activity yet" description="Project changes will appear here." />;
  }

  return (
    <div className="space-y-4">
      <ol className="space-y-4">
        {items.map((item) => (
          <li key={item._id} className="flex items-start justify-between gap-3 border-b border-gray-100 pb-3">
            <p className="min-w-0 text-sm text-gray-700">
              {item.task?._id && !taskId ? (
                <Link
                  to={`/projects/${projectId}/tasks/${item.task._id}`}
                  className="font-medium text-primary-700 hover:underline"
                >
                  {describeActivity(item)}
                </Link>
              ) : (
                describeActivity(item)
              )}
            </p>
            <time
              className="flex-shrink-0 text-xs text-gray-400"
              dateTime={item.createdAt}
              title={new Date(item.createdAt).toLocaleString()}
            >
              {timeAgo(item.createdAt)}
            </time>
          </li>
        ))}
      </ol>
      {error && <p role="alert" className="text-sm text-error-700">{error}</p>}
      {hasMore && (
        <button
          type="button"
          onClick={() => loadActivities({ append: true })}
          disabled={loadingMore}
          className="btn-secondary text-sm"
        >
          {loadingMore ? "Loading..." : "Load more"}
        </button>
      )}
    </div>
  );
}
