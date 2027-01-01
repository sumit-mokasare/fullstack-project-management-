import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, useLocation, Link } from "react-router-dom";
import {
  ArrowLeft,
  Trash2,
  Plus,
  Check,
  FileText,
  User as UserIcon,
  Calendar,
  Pencil,
  MessageSquare,
  Send,
  Activity as ActivityIcon,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useProjectPermissions } from "@/hooks/useProjectPermissions";
import { NO_PERMISSION_TEXT } from "@/lib/permissions";
import { FullPageSpinner, ButtonSpinner } from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/context/ToastContext";
import ActivityFeed from "@/components/activity/ActivityFeed";
import { useProjectEvents } from "@/hooks/useProjectEvents";
import {
  getApiFieldErrors,
  getFirstFieldErrors,
  subtaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
  commentSchema,
} from "@/lib/velidetorSchema";

const statuses = ["todo", "in_progress", "done"];
const statusVariants = { todo: "default", in_progress: "warning", done: "success" };
const disabledClass = "disabled:opacity-50 disabled:cursor-not-allowed";

export default function TaskDetail() {
  const { projectId, taskId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user } = useAuth();
  const { can, role } = useProjectPermissions(projectId);
  const [task, setTask] = useState(null);
  const [subtasks, setSubtasks] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState("");
  const [commentContent, setCommentContent] = useState("");
  const [commentFieldError, setCommentFieldError] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editingCommentContent, setEditingCommentContent] = useState("");
  const [deletingComment, setDeletingComment] = useState(null);
  const [commentDeleting, setCommentDeleting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showEdit, setShowEdit] = useState(Boolean(location.state?.openEdit)); // opened from the list's edit icon
  const [showSubtask, setShowSubtask] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [deleteAttachmentTarget, setDeleteAttachmentTarget] = useState(null);
  const [attachmentDeleting, setAttachmentDeleting] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editLabels, setEditLabels] = useState("");
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [subtaskCompleted, setSubtaskCompleted] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const fetchComments = useCallback(async () => {
    setCommentsLoading(true);
    setCommentsError("");
    const res = await api.get(`/comment/${projectId}/${taskId}`);
    setCommentsLoading(false);
    if (res.success) {
      setComments(res.data || []);
    } else {
      setCommentsError(res.message || "Failed to load comments");
    }
  }, [projectId, taskId]);

  const fetchTask = useCallback(async () => {
    setLoading(true);
    setError("");
    const [taskRes, subRes] = await Promise.all([
      api.get(`/task/${projectId}/task/${taskId}`),
      api.get(`/task/${projectId}/subtask/${taskId}`).catch(() => null),
    ]);
    setLoading(false);
    if (taskRes.success) {
      setTask(taskRes.data);
      setEditTitle(taskRes.data.title || "");
      setEditDesc(taskRes.data.description || "");
      setEditEmail(taskRes.data.assignedTo?.email || "");
      setEditDueDate(taskRes.data.dueDate ? new Date(taskRes.data.dueDate).toISOString().slice(0, 10) : "");
      setEditLabels((taskRes.data.labels || []).join(", "));
    } else {
      setError(taskRes.message || "Failed to load task");
    }
    if (subRes?.success) setSubtasks(subRes.data || []);
    else setSubtasks([]);
  }, [projectId, taskId]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const refreshAfterProjectEvent = useCallback(() => {
    fetchTask();
    fetchComments();
  }, [fetchTask, fetchComments]);
  useProjectEvents(projectId, refreshAfterProjectEvent);

  const handlePostComment = async (e) => {
    e.preventDefault();
    if (!can.addComment) return;
    setCommentFieldError("");
    const result = commentSchema.safeParse({ content: commentContent });
    if (!result.success) {
      setCommentFieldError(result.error.issues[0]?.message || "Enter a comment");
      return;
    }
    setCommentSubmitting(true);
    const res = await api.post(`/comment/${projectId}/${taskId}`, result.data);
    setCommentSubmitting(false);
    if (res.success) {
      setComments((current) => [...current, res.data]);
      setCommentsError("");
      setCommentContent("");
      toast.success("Comment added.");
    } else {
      const errors = getApiFieldErrors(res);
      setCommentFieldError(errors.content || "");
      if (!errors.content) toast.error(res.message || "Failed to add comment");
    }
  };

  const handleSaveComment = async (commentId) => {
    if (!can.editComment) return;
    setCommentFieldError("");
    const result = commentSchema.safeParse({ content: editingCommentContent });
    if (!result.success) {
      setCommentFieldError(result.error.issues[0]?.message || "Enter a comment");
      return;
    }
    setCommentSubmitting(true);
    const res = await api.put(`/comment/${projectId}/comment/${commentId}`, result.data);
    setCommentSubmitting(false);
    if (res.success) {
      setComments((current) => current.map((comment) => (comment._id === commentId ? res.data : comment)));
      setCommentsError("");
      setEditingCommentId(null);
      setEditingCommentContent("");
      toast.success("Comment updated.");
    } else {
      const errors = getApiFieldErrors(res);
      setCommentFieldError(errors.content || "");
      if (!errors.content) toast.error(res.message || "Failed to update comment");
    }
  };

  const handleDeleteComment = async () => {
    if (!deletingComment) return;
    setCommentDeleting(true);

    const res = await api.delete(`/comment/${projectId}/comment/${deletingComment._id}`);
    setCommentDeleting(false);

    if (res.success) {
      setComments((current) => current.filter((comment) => comment._id !== deletingComment._id));
      setCommentsError("");
      toast.success("Comment deleted.");
    } else {
      toast.error(res.message || "Failed to delete comment");
    }
    setDeletingComment(null);
  };

  const handleDeleteAttachment = async () => {
    if (!deleteAttachmentTarget) return;
    setAttachmentDeleting(true);
    const res = await api.delete(`/task/${projectId}/task/${taskId}/attachments/${deleteAttachmentTarget._id}`);
    setAttachmentDeleting(false);
    if (res.success) {
      setTask((current) => ({
        ...current,
        attachments: current.attachments.filter((attachment) => attachment._id !== deleteAttachmentTarget._id),
      }));
      toast.success("Attachment deleted.");
    } else {
      toast.error(res.message || "Failed to delete attachment");
    }
    setDeleteAttachmentTarget(null);
  };

  const handleStatusChange = async (newStatus) => {
    if (!can.changeStatus) return;
    const result = updateTaskStatusSchema.safeParse({ status: newStatus });
    if (!result.success) {
      toast.error(result.error.issues[0]?.message || "Invalid task status");
      return;
    }
    setActionLoading(true);
    const res = await api.put(`/task/${projectId}/updateStatus/${taskId}`, result.data);
    setActionLoading(false);
    if (res.success) {
      setTask({ ...task, status: newStatus });
      toast.success("Task status updated.");
    } else {
      toast.error(res.message || "Failed to update status");
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!can.editTask) return;
    setFieldErrors({});
    const result = updateTaskSchema.safeParse({
      title: editTitle,
      description: editDesc,
      email: editEmail,
      dueDate: editDueDate || null,
      labels: editLabels,
    });
    if (!result.success) {
      setFieldErrors(getFirstFieldErrors(result.error.issues));
      return;
    }
    setActionLoading(true);
    const res = await api.put(`/task/${projectId}/task/${taskId}`, result.data);
    setActionLoading(false);
    if (res.success) {
      setTask(res.data);
      setShowEdit(false);
      toast.success("Task changes saved.");
    } else {
      const apiErrors = getApiFieldErrors(res);
      if (Object.keys(apiErrors).length) setFieldErrors(apiErrors);
      else toast.error(res.message || "Failed to update task");
    }
  };

  const handleDelete = async () => {
    if (!can.deleteTask) return;
    setActionLoading(true);
    const res = await api.delete(`/task/${projectId}/task/${taskId}`);
    setActionLoading(false);
    if (res.success) {
      navigate(`/projects/${projectId}`);
      toast.success("Task moved to trash.");
    } else {
      toast.error(res.message || "Failed to delete task");
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!can.addSubtask) return;
    const result = subtaskSchema.safeParse({
      title: subtaskTitle,
      isCompleted: subtaskCompleted,
    });
    if (!result.success) {
      setFieldErrors(getFirstFieldErrors(result.error.issues));
      return;
    }
    setActionLoading(true);
    const res = await api.post(`/task/${projectId}/subtask/${taskId}`, result.data);
    setActionLoading(false);
    if (res.success) {
      setSubtasks([...subtasks, res.data]);
      setSubtaskTitle("");
      setSubtaskCompleted(false);
      setShowSubtask(false);
      toast.success("Subtask added.");
    } else {
      const apiErrors = getApiFieldErrors(res);
      if (Object.keys(apiErrors).length) setFieldErrors(apiErrors);
      else toast.error(res.message || "Failed to add subtask");
    }
  };

  const toggleSubtask = async (subtask) => {
    if (!can.toggleSubtask) return;
    const result = subtaskSchema.safeParse({
      title: subtask.title,
      isCompleted: !subtask.isCompleted,
    });
    if (!result.success) {
      toast.error(result.error.issues[0]?.message || "Subtask details are invalid");
      return;
    }
    setActionLoading(true);
    const res = await api.put(`/task/${projectId}/updatedSubTask/${taskId}/${subtask._id}`, result.data);
    setActionLoading(false);
    if (res.success) {
      setSubtasks(subtasks.map((s) => (s._id === subtask._id ? res.data : s)));
      toast.success("Subtask updated.");
    } else {
      toast.error(res.message || "Failed to update subtask");
    }
  };

  const deleteSubtask = async (subtaskId) => {
    if (!can.deleteSubtask) return;
    setActionLoading(true);
    const res = await api.delete(`/task/${projectId}/updatedSubTask/${taskId}/${subtaskId}`);
    setActionLoading(false);
    if (res.success) {
      setSubtasks(subtasks.filter((s) => s._id !== subtaskId));
      toast.success("Subtask deleted.");
    } else {
      toast.error(res.message || "Failed to delete subtask");
    }
  };

  if (loading) return <FullPageSpinner label="Loading task..." />;
  if (error) return <ErrorState message={error} onRetry={fetchTask} />;
  if (!task) return <ErrorState message="Task not found" />;

  return (
    <div className="space-y-6">
      <Link
        to={`/projects/${projectId}`}
        className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors w-fit"
      >
        <ArrowLeft size={16} /> Back to project
      </Link>

      <div className="card p-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <Badge variant={statusVariants[task.status]}>{task.status.replace("_", " ")}</Badge>
              {(task.labels || []).map((label) => (
                <Badge key={label} variant="primary">
                  {label}
                </Badge>
              ))}
            </div>
            <h1 className="text-2xl font-bold text-gray-900">{task.title}</h1>
            <p className="text-gray-600 mt-2">{task.description}</p>
            <div className="flex flex-wrap items-center gap-4 mt-4 text-sm text-gray-500">
              <span className="flex items-center gap-1.5">
                <UserIcon size={14} /> Assigned to: {task.assignedTo?.fullname || "N/A"}
              </span>
              <span className="flex items-center gap-1.5">
                <UserIcon size={14} /> Assigned by: {task.assignedBy?.fullname || "N/A"}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar size={14} /> {new Date(task.createdAt).toLocaleDateString()}
              </span>
              {task.dueDate && (
                <span className="flex items-center gap-1.5">
                  <Calendar size={14} /> Due {new Date(`${task.dueDate.slice(0, 10)}T12:00:00`).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <button
              onClick={() => {
                setFieldErrors({});
                setShowEdit(true);
              }}
              disabled={!can.editTask}
              title={!can.editTask ? NO_PERMISSION_TEXT : undefined}
              className={`btn-secondary text-sm ${disabledClass}`}
            >
              <Pencil size={16} /> Edit
            </button>
            <button
              onClick={() => setShowDelete(true)}
              disabled={!can.deleteTask}
              title={!can.deleteTask ? NO_PERMISSION_TEXT : undefined}
              className={`btn-danger text-sm ${disabledClass}`}
            >
              <Trash2 size={16} /> Delete
            </button>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-gray-100">
          <label className="label">Change Status</label>
          <div className="flex gap-2">
            {statuses.map((s) => (
              <button
                key={s}
                onClick={() => handleStatusChange(s)}
                disabled={actionLoading || task.status === s || !can.changeStatus}
                title={!can.changeStatus ? NO_PERMISSION_TEXT : undefined}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${disabledClass} ${task.status === s ? "bg-primary-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              >
                {s.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>
      </div>

      {task.attachments && task.attachments.length > 0 && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-900 mb-3">Attachments</h3>
          <div className="space-y-2">
            {task.attachments.map((file, idx) => (
              <div key={file._id || idx} className="flex items-center gap-3 rounded-lg bg-gray-50 p-3">
                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-w-0 flex-1 items-center gap-3 hover:text-primary-700"
                >
                  <FileText size={18} className="flex-shrink-0 text-gray-400" />
                  <span className="truncate text-sm text-primary-600">Attachment {idx + 1}</span>
                  <span className="shrink-0 text-xs text-gray-400">{(file.size / 1024).toFixed(0)} KB</span>
                </a>
                {can.editTask && (
                  <button
                    type="button"
                    onClick={() => setDeleteAttachmentTarget(file)}
                    disabled={attachmentDeleting}
                    aria-label={`Delete attachment ${idx + 1}`}
                    className="rounded p-1.5 text-error-500 hover:bg-error-50 disabled:opacity-50"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-900">Subtasks</h3>
          <button
            onClick={() => {
              setFieldErrors({});
              setShowSubtask(true);
            }}
            disabled={!can.addSubtask}
            title={!can.addSubtask ? NO_PERMISSION_TEXT : undefined}
            className={`btn-ghost text-sm text-primary-600 ${disabledClass}`}
          >
            <Plus size={16} /> Add Subtask
          </button>
        </div>
        {subtasks.length === 0 ? (
          <EmptyState icon={Check} title="No subtasks" description="Break this task into smaller steps." />
        ) : (
          <div className="space-y-2">
            {subtasks.map((subtask) => (
              <div key={subtask._id} className="flex items-center gap-3 p-3 rounded-lg bg-gray-50">
                <button
                  onClick={() => toggleSubtask(subtask)}
                  disabled={actionLoading || !can.toggleSubtask}
                  title={!can.toggleSubtask ? NO_PERMISSION_TEXT : undefined}
                  aria-label={subtask.isCompleted ? "Mark as not completed" : "Mark as completed"}
                  className={`flex h-5 w-5 items-center justify-center rounded border transition-colors flex-shrink-0 ${disabledClass} ${subtask.isCompleted ? "bg-success-500 border-success-500 text-white" : "border-gray-300 hover:border-primary-400"}`}
                >
                  {subtask.isCompleted && <Check size={12} />}
                </button>
                <span
                  className={`text-sm flex-1 ${subtask.isCompleted ? "line-through text-gray-400" : "text-gray-700"}`}
                >
                  {subtask.title}
                </span>
                <button
                  onClick={() => deleteSubtask(subtask._id)}
                  disabled={actionLoading || !can.deleteSubtask}
                  title={!can.deleteSubtask ? NO_PERMISSION_TEXT : "Delete subtask"}
                  aria-label="Delete subtask"
                  className={`p-1 text-gray-400 hover:text-error-500 transition-colors ${disabledClass}`}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <section className="card p-5" aria-labelledby="task-comments-heading">
        <div className="mb-4 flex items-center gap-2">
          <MessageSquare aria-hidden="true" className="h-5 w-5 text-gray-500" />
          <h3 id="task-comments-heading" className="font-semibold text-gray-900">
            Comments
          </h3>
          <span className="text-sm text-gray-500">({comments.length})</span>
        </div>

        {commentsLoading ? (
          <p className="text-sm text-gray-500">Loading comments...</p>
        ) : commentsError ? (
          <div className="space-y-2" role="alert">
            <p className="text-sm text-error-700">{commentsError}</p>
            <button type="button" onClick={fetchComments} className="btn-secondary text-sm">
              Retry
            </button>
          </div>
        ) : comments.length === 0 ? (
          <p className="mb-4 text-sm text-gray-500">No comments yet. Start the conversation.</p>
        ) : (
          <div className="mb-5 space-y-4">
            {comments.map((comment) => {
              const isAuthor = (comment.author?._id || comment.author) === (user?._id || user?.id);
              const isProjectAdmin = can.deleteComment && ["admin", "project_admin"].includes(role);
              const canEditThisComment = can.editComment && isAuthor;
              const canDeleteThisComment = can.deleteComment && (isAuthor || isProjectAdmin);
              const isEditing = editingCommentId === comment._id;

              return (
                <article key={comment._id} className="border-t border-gray-100 pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900">
                          {comment.author?.fullname || comment.author?.username || "Unknown member"}
                        </span>
                        <time className="text-xs text-gray-400" dateTime={comment.createdAt}>
                          {new Date(comment.createdAt).toLocaleString()}
                        </time>
                        {comment.editedAt && <span className="text-xs text-gray-400">(edited)</span>}
                      </div>
                      {isEditing ? (
                        <div className="space-y-2">
                          <textarea
                            value={editingCommentContent}
                            onChange={(e) => setEditingCommentContent(e.target.value)}
                            maxLength={1000}
                            rows={3}
                            className="input resize-y"
                            aria-label="Edit comment"
                            aria-invalid={!!commentFieldError}
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveComment(comment._id)}
                              disabled={commentSubmitting}
                              className="btn-primary text-sm"
                            >
                              {commentSubmitting ? <ButtonSpinner /> : "Save"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(null);
                                setCommentFieldError("");
                              }}
                              className="btn-secondary text-sm"
                            >
                              Cancel
                            </button>
                          </div>
                          {commentFieldError && <p className="text-xs text-error-600">{commentFieldError}</p>}
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap break-words text-sm text-gray-700">{comment.content}</p>
                      )}
                    </div>
                    {!isEditing && (
                      <div className="flex flex-shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCommentId(comment._id);
                            setEditingCommentContent(comment.content);
                            setCommentFieldError("");
                          }}
                          // disabled={!canEditThisComment}
                          // title={!canEditThisComment ? "Only the comment author can edit this comment" : "Edit comment"}
                          aria-label="Edit comment"
                          className={`rounded p-2  text-gray-500 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40  ${!canEditThisComment && "hidden"}`}
                        >
                          <Pencil aria-hidden="true" size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingComment(comment)}
                          // disabled={!canDeleteThisComment}
                          // title={
                          //   !canDeleteThisComment
                          //     ? "Only the author or project admins can delete this comment"
                          //     : "Delete comment"
                          // }
                          aria-label="Delete comment"
                          className={`rounded p-2 text-gray-500 hover:bg-error-50 hover:text-error-600 disabled:cursor-not-allowed disabled:opacity-40 ${!canDeleteThisComment && "hidden"}`}
                        >
                          <Trash2 aria-hidden="true" size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <form onSubmit={handlePostComment} className="space-y-2 border-t border-gray-100 pt-4">
          <label htmlFor="new-task-comment" className="label">
            Add a comment
          </label>
          <textarea
            id="new-task-comment"
            value={commentContent}
            onChange={(e) => setCommentContent(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Write a comment..."
            className="input resize-y"
            disabled={!can.addComment}
            aria-invalid={!!commentFieldError}
          />
          {commentFieldError && !editingCommentId && <p className="text-xs text-error-600">{commentFieldError}</p>}
          {!can.addComment && (
            <p className="text-xs text-gray-500" title={NO_PERMISSION_TEXT}>
              You do not have permission to add comments.
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-gray-400">{commentContent.length}/1000</span>
            <button
              type="submit"
              disabled={!can.addComment || commentSubmitting}
              title={!can.addComment ? NO_PERMISSION_TEXT : undefined}
              className="btn-primary text-sm"
            >
              {commentSubmitting ? (
                <ButtonSpinner />
              ) : (
                <>
                  <Send size={15} /> Post
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      <section className="card p-5" aria-labelledby="task-activity-heading">
        <div className="mb-4 flex items-center gap-2">
          <ActivityIcon aria-hidden="true" className="h-5 w-5 text-gray-500" />
          <h3 id="task-activity-heading" className="font-semibold text-gray-900">
            Recent activity
          </h3>
        </div>
        <ActivityFeed projectId={projectId} taskId={taskId} compact />
      </section>

      <Modal isOpen={showEdit && can.editTask} onClose={() => setShowEdit(false)} title="Edit Task" size="md">
        <form onSubmit={handleEdit} className="space-y-4">
          <div>
            <label className="label">Title</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="input"
              required
              minLength={3}
              aria-invalid={!!fieldErrors.title}
            />
            {fieldErrors.title && <p className="mt-1 text-xs text-error-600">{fieldErrors.title}</p>}
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="input min-h-[100px] resize-y"
              required
              minLength={5}
              aria-invalid={!!fieldErrors.description}
            />
            {fieldErrors.description && <p className="mt-1 text-xs text-error-600">{fieldErrors.description}</p>}
          </div>
          <div>
            <label className="label">Assign To (email)</label>
            <input
              type="email"
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
              className="input"
              required
              aria-invalid={!!fieldErrors.email}
            />
            {fieldErrors.email && <p className="mt-1 text-xs text-error-600">{fieldErrors.email}</p>}
          </div>
          <div>
            <label htmlFor="task-edit-due-date" className="label">
              Due date
            </label>
            <input
              id="task-edit-due-date"
              type="date"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
              className="input"
              aria-invalid={!!fieldErrors.dueDate}
            />
            {fieldErrors.dueDate && <p className="mt-1 text-xs text-error-600">{fieldErrors.dueDate}</p>}
          </div>
          <div>
            <label htmlFor="task-edit-labels" className="label">
              Labels (comma separated, up to 10)
            </label>
            <input
              id="task-edit-labels"
              type="text"
              value={editLabels}
              onChange={(e) => setEditLabels(e.target.value)}
              className="input"
              aria-invalid={!!fieldErrors.labels}
            />
            {fieldErrors.labels && <p className="mt-1 text-xs text-error-600">{fieldErrors.labels}</p>}
          </div>
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={actionLoading} className="btn-primary flex-1">
              {actionLoading ? <ButtonSpinner /> : "Save Changes"}
            </button>
            <button type="button" onClick={() => setShowEdit(false)} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={showSubtask && can.addSubtask} onClose={() => setShowSubtask(false)} title="Add Subtask" size="sm">
        <form onSubmit={handleAddSubtask} className="space-y-4">
          <div>
            <label className="label">Subtask Title</label>
            <input
              type="text"
              value={subtaskTitle}
              onChange={(e) => setSubtaskTitle(e.target.value)}
              placeholder="What needs to be done?"
              className="input"
              required
              minLength={3}
              aria-invalid={!!fieldErrors.title}
            />
            {fieldErrors.title && <p className="mt-1 text-xs text-error-600">{fieldErrors.title}</p>}
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={subtaskCompleted}
              onChange={(e) => setSubtaskCompleted(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm text-gray-700">Mark as completed</span>
          </label>
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={actionLoading} className="btn-primary flex-1">
              {actionLoading ? <ButtonSpinner /> : "Add Subtask"}
            </button>
            <button type="button" onClick={() => setShowSubtask(false)} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={showDelete && can.deleteTask}
        onClose={() => setShowDelete(false)}
        onConfirm={handleDelete}
        title="Delete task?"
        message="This will move the task to project trash. It can be restored for 30 days."
        confirmLabel="Move to trash"
      />
      <ConfirmDialog
        isOpen={!!deletingComment}
        onClose={() => {
          if (!commentDeleting) setDeletingComment(null);
        }}
        onConfirm={handleDeleteComment}
        title="Delete comment?"
        message="This comment will be permanently deleted."
        confirmLabel={commentDeleting ? "Deleting..." : "Delete comment"}
      />
      <ConfirmDialog
        isOpen={!!deleteAttachmentTarget}
        onClose={() => {
          if (!attachmentDeleting) setDeleteAttachmentTarget(null);
        }}
        onConfirm={handleDeleteAttachment}
        title="Delete attachment?"
        message="This file will be permanently removed from the task."
        confirmLabel={attachmentDeleting ? "Deleting..." : "Delete attachment"}
      />
    </div>
  );
}
