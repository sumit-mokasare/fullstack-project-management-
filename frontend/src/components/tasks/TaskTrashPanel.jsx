import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/context/ToastContext";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import { ButtonSpinner } from "@/components/ui/Spinner";

export default function TaskTrashPanel({ projectId }) {
  const toast = useToast();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchTrash = useCallback(async () => {
    setLoading(true);
    setError("");
    const response = await api.get(`/task/${projectId}/trash`);
    setLoading(false);
    if (response.success) setTasks(response.data || []);
    else setError(response.message || "Could not load project trash.");
  }, [projectId]);

  useEffect(() => {
    fetchTrash();
  }, [fetchTrash]);

  const restoreTask = async (task) => {
    setActionId(task._id);
    const response = await api.post(`/task/${projectId}/task/${task._id}/restore`, {});
    setActionId(null);
    if (!response.success) {
      toast.error(response.message || "Could not restore task.");
      return;
    }
    setTasks((current) => current.filter((item) => item._id !== task._id));
    toast.success("Task restored.");
  };

  const permanentlyDeleteTask = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setActionId(target._id);
    const response = await api.delete(`/task/${projectId}/trash/${target._id}`);
    setActionId(null);
    if (!response.success) {
      toast.error(response.message || "Could not permanently delete task.");
      return;
    }
    setTasks((current) => current.filter((item) => item._id !== target._id));
    toast.success("Task permanently deleted.");
    setDeleteTarget(null);
  };

  if (loading) return <p className="py-8 text-center text-sm text-gray-500">Loading trash...</p>;
  if (error) return <ErrorState message={error} onRetry={fetchTrash} />;
  if (tasks.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={Trash2} title="Trash is empty" description="Deleted tasks can be restored for 30 days." />
      </div>
    );
  }

  return (
    <section className="space-y-4" aria-labelledby="trash-heading">
      <div>
        <h2 id="trash-heading" className="text-lg font-semibold text-gray-900">Task trash</h2>
        <p className="mt-1 text-sm text-gray-500">Items are permanently purged 30 days after deletion.</p>
      </div>
      <div className="card divide-y divide-gray-100">
        {tasks.map((task) => (
          <div key={task._id} className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <h3 className="truncate font-medium text-gray-900">{task.title}</h3>
              <p className="mt-1 text-xs text-gray-500">
                Deleted {new Date(task.deletedAt).toLocaleDateString()}
                {task.deletedBy?.fullname ? ` by ${task.deletedBy.fullname}` : ""}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => restoreTask(task)}
                disabled={actionId === task._id}
                className="btn-secondary text-sm"
              >
                {actionId === task._id ? <ButtonSpinner /> : <RotateCcw size={15} />}
                Restore
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(task)}
                disabled={actionId === task._id}
                className="btn-danger text-sm"
              >
                <Trash2 size={15} /> Delete permanently
              </button>
            </div>
          </div>
        ))}
      </div>
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!actionId) setDeleteTarget(null);
        }}
        onConfirm={permanentlyDeleteTask}
        title="Delete task permanently?"
        message={`"${deleteTarget?.title || "This task"}" and its comments, subtasks, and attachments will be permanently removed.`}
        confirmLabel={actionId ? "Deleting..." : "Delete permanently"}
      />
    </section>
  );
}
