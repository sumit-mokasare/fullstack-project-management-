import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, StickyNote, Plus, Trash2, Pencil, User as UserIcon } from "lucide-react";
import { api } from "@/lib/api";
import { useProjectPermissions } from "@/hooks/useProjectPermissions";
import { NO_PERMISSION_TEXT } from "@/lib/permissions";
import { FullPageSpinner, ButtonSpinner } from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/context/ToastContext";
import { getApiFieldErrors, getFirstFieldErrors, noteSchema } from "@/lib/velidetorSchema";

const disabledClass = "disabled:opacity-50 disabled:cursor-not-allowed";

// Props (all optional):
// - embedded: true when shown inside the project's Notes tab (hides the back link)
// - can:      permissions object from the parent (skips an extra request)
export default function NotesPage({ embedded = false, can: canFromParent }) {
  const { projectId } = useParams();
  const toast = useToast();
  const { can: canFromHook } = useProjectPermissions(projectId, { skip: !!canFromParent });
  const can = canFromParent || canFromHook;

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [content, setContent] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    setError("");
    const res = await api.get(`/note/${projectId}`);
    setLoading(false);
    if (res.success) {
      setNotes(res.data || []);
    } else {
      setError(res.message || "Failed to load notes");
    }
  }, [projectId]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const openCreate = () => {
    setFieldErrors({});
    setContent("");
    setShowCreate(true);
  };

  const openEdit = (note) => {
    setFieldErrors({});
    setShowEdit(note);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!can.createNote) return;
    setFieldErrors({});
    const result = noteSchema.safeParse({ content });
    if (!result.success) {
      setFieldErrors(getFirstFieldErrors(result.error.issues));
      return;
    }
    setActionLoading(true);
    const res = await api.post(`/note/${projectId}`, result.data);
    setActionLoading(false);
    if (res.success) {
      setNotes([res.data, ...notes]);
      setContent("");
      setShowCreate(false);
      toast.success("Note added.");
    } else {
      const apiErrors = getApiFieldErrors(res);
      if (Object.keys(apiErrors).length) setFieldErrors(apiErrors);
      else toast.error(res.message || "Failed to create note");
    }
  };

  const handleEdit = async (e) => {
    e.preventDefault();
    if (!can.editNote) return;
    setFieldErrors({});
    const result = noteSchema.safeParse({ content: showEdit.content });
    if (!result.success) {
      setFieldErrors(getFirstFieldErrors(result.error.issues));
      return;
    }
    setActionLoading(true);
    const res = await api.put(`/note/${projectId}/notes/${showEdit._id}`, result.data);
    setActionLoading(false);
    if (res.success) {
      setNotes(notes.map((n) => (n._id === showEdit._id ? res.data : n)));
      setShowEdit(null);
      toast.success("Note changes saved.");
    } else {
      const apiErrors = getApiFieldErrors(res);
      if (Object.keys(apiErrors).length) setFieldErrors(apiErrors);
      else toast.error(res.message || "Failed to update note");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !can.deleteNote) return;
    const target = deleteTarget;
    setActionLoading(true);
    const res = await api.delete(`/note/${projectId}/notes/${target._id}`);
    setActionLoading(false);
    setDeleteTarget(null);
    if (res.success) {
      setNotes(notes.filter((n) => n._id !== target._id));
      toast.success("Note deleted.");
    } else {
      toast.error(res.message || "Failed to delete note");
    }
  };

  if (loading) return <FullPageSpinner label="Loading notes..." />;
  if (error) return <ErrorState message={error} onRetry={fetchNotes} />;

  const addButton = (
    <button
      onClick={openCreate}
      disabled={!can.createNote}
      title={!can.createNote ? NO_PERMISSION_TEXT : undefined}
      className={`btn-primary ${disabledClass}`}
    >
      <Plus size={18} /> Add Note
    </button>
  );

  return (
    <div className="space-y-6">
      {!embedded && (
        <Link
          to={`/projects/${projectId}`}
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-700 transition-colors w-fit"
        >
          <ArrowLeft size={16} /> Back to project
        </Link>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Project Notes</h1>
          <p className="text-gray-500 mt-1">Important notes and updates for this project</p>
        </div>
        {addButton}
      </div>

      {notes.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={StickyNote}
            title="No notes yet"
            description={
              can.createNote
                ? "Add notes to keep your team informed about important details."
                : "No notes have been added to this project yet."
            }
            action={addButton}
          />
        </div>
      ) : (
        <div className="space-y-3">
          {notes.map((note) => (
            <div key={note._id} className="card p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <div className="h-9 w-9 rounded-lg bg-accent-50 flex items-center justify-center flex-shrink-0">
                    <StickyNote className="h-4 w-4 text-accent-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-gray-800 whitespace-pre-wrap">{note.content}</p>
                    <div className="flex items-center gap-2 mt-3 text-xs text-gray-400">
                      <UserIcon size={12} />
                      <span>{note.createdBy?.fullname || "Unknown"}</span>
                      <span>·</span>
                      <span>{new Date(note.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-1 flex-shrink-0">
                  <button
                    onClick={() => openEdit(note)}
                    disabled={!can.editNote}
                    title={!can.editNote ? NO_PERMISSION_TEXT : "Edit note"}
                    aria-label="Edit note"
                    className={`p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors ${disabledClass}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(note)}
                    disabled={!can.deleteNote}
                    title={!can.deleteNote ? NO_PERMISSION_TEXT : "Delete note"}
                    aria-label="Delete note"
                    className={`p-1.5 rounded-lg text-gray-400 hover:text-error-500 hover:bg-error-50 transition-colors ${disabledClass}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={showCreate && can.createNote} onClose={() => setShowCreate(false)} title="Add Note" size="md">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="label">Note Content</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your note here..."
              className="input min-h-[120px] resize-y"
              required
              aria-invalid={!!fieldErrors.content}
            />
            {fieldErrors.content && <p className="mt-1 text-xs text-error-600">{fieldErrors.content}</p>}
          </div>
          <div className="flex gap-3">
            <button type="submit" disabled={actionLoading} className="btn-primary flex-1">
              {actionLoading ? <ButtonSpinner /> : "Add Note"}
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!showEdit && can.editNote} onClose={() => setShowEdit(null)} title="Edit Note" size="md">
        {showEdit && (
          <form onSubmit={handleEdit} className="space-y-4">
            <div>
              <label className="label">Note Content</label>
              <textarea
                value={showEdit.content}
                onChange={(e) => setShowEdit({ ...showEdit, content: e.target.value })}
                className="input min-h-[120px] resize-y"
                required
                aria-invalid={!!fieldErrors.content}
              />
              {fieldErrors.content && <p className="mt-1 text-xs text-error-600">{fieldErrors.content}</p>}
            </div>
            <div className="flex gap-3">
              <button type="submit" disabled={actionLoading} className="btn-primary flex-1">
                {actionLoading ? <ButtonSpinner /> : "Save Changes"}
              </button>
              <button type="button" onClick={() => setShowEdit(null)} className="btn-secondary">
                Cancel
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget && can.deleteNote}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete note?"
        message="This note will be permanently deleted."
        confirmLabel="Delete"
      />
    </div>
  );
}
