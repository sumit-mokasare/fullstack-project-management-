import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FolderKanban,
  Plus,
  Search,
  Pin,
  Pencil,
  Trash2,
  Users,
  Archive,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { api } from "@/lib/api";
import { timeAgo } from "../../lib/Timeago";
import { getPermissions, NO_PERMISSION_TEXT } from "@/lib/permissions";
import { usePinnedProjects } from "../../context/Pinnedprojectscontext ";
import { FullPageSpinner } from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/context/ToastContext";

// Works whether your API sends a number or the members array
const getMemberCount = (project) => {
  const value = project.membersCount ?? project.memberCount ?? project.members;
  if (typeof value === "number") return value;
  if (Array.isArray(value)) return value.length;
  return null;
};

const iconBtn =
  "inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

export default function ProjectList() {
  const { isPinned, togglePin, unpin, syncPinned } = usePinnedProjects();
  const toast = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [view, setView] = useState("active");
  const [page, setPage] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pagination, setPagination] = useState({
    totalCount: 0,
    page: 1,
    limit: 10,
    totalPages: 0,
  });

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(page), limit: "10" });
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (view !== "trash") params.set("archived", String(view === "archived"));
    const endpoint = view === "trash" ? "/project/trash" : "/project/getProject";
    const res = await api.get(`${endpoint}?${params}`);
    setLoading(false);
    if (res.success) {
      setProjects(res.data?.projects || []);
      setPagination(res.data || { totalCount: 0, page: 1, limit: 10, totalPages: 0 });
      if (res.data?.page && res.data.page !== page) setPage(res.data.page);
    } else {
      setError(res.message || "Failed to load projects");
    }
  }, [debouncedSearch, page, view]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timeout);
  }, [search]);

  // Keep pinned names fresh without treating the current page as the full project list.
  useEffect(() => {
    if (!loading && !error && view !== "trash") syncPinned(projects);
  }, [projects, loading, error, syncPinned, view]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    const permanently = Boolean(target.deletedAt);
    const res = await api.delete(
      permanently ? `/project/trash/${target._id}` : `/project/${target._id}`,
    );
    if (res.success) {
      if (!permanently) unpin(target._id);
      await fetchProjects();
      toast.success(permanently ? "Project permanently deleted." : "Project moved to trash.");
    } else {
      toast.error(res.message || (permanently ? "Failed to permanently delete project" : "Failed to move project to trash"));
    }
  };

  const handleRestore = async (project) => {
    const response = await api.post(`/project/${project._id}/restore`, {});
    if (!response.success) {
      toast.error(response.message || "Could not restore project.");
      return;
    }
    await fetchProjects();
    toast.success("Project restored.");
  };

  const handleArchive = async (project) => {
    const archived = !project.archivedAt;
    const response = await api.patch(`/project/${project._id}/archive`, { archived });
    if (!response.success) {
      toast.error(response.message || "Could not update project archive state.");
      return;
    }
    await fetchProjects();
    toast.success(archived ? "Project archived." : "Project restored.");
  };

  const filtered = projects
    // pinned projects first
    .sort((a, b) => Number(isPinned(b._id)) - Number(isPinned(a._id)));

  if (loading) return <FullPageSpinner label="Loading projects..." />;
  if (error) return <ErrorState message={error} onRetry={fetchProjects} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => { setView("active"); setPage(1); }}
            aria-pressed={view === "active"}
            className={view === "active" ? "btn-primary" : "btn-secondary"}
          >
            Active
          </button>
          <button
            type="button"
            onClick={() => { setView("archived"); setPage(1); }}
            aria-pressed={view === "archived"}
            className={view === "archived" ? "btn-primary" : "btn-secondary"}
          >
            Archived
          </button>
          <button
            type="button"
            onClick={() => { setView("trash"); setPage(1); }}
            aria-pressed={view === "trash"}
            className={view === "trash" ? "btn-primary" : "btn-secondary"}
          >
            Trash
          </button>
          {view !== "trash" && (
            <Link to="/projects/create" className="btn-primary">
              <Plus size={18} /> Create New Project
            </Link>
          )}
        </div>
      </div>

      <div className="relative max-w-md">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          value={search}
          maxLength={100}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search projects..."
          className="input pl-10"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FolderKanban}
            title={search ? "No matching projects" : view === "trash" ? "Project trash is empty" : view === "archived" ? "No archived projects" : "No projects yet"}
            description={search ? "Try a different search term." : view === "trash" ? "Deleted projects can be restored for 30 days." : view === "archived" ? "Archived projects appear here." : "Create your first project to get started."}
            action={
              !search && view === "active" && (
                <Link to="/projects/create" className="btn-primary">
                  <Plus size={18} /> Create Project
                </Link>
              )
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="border-b border-gray-200">
                <tr>
                  <th className="text-left text-sm font-semibold text-gray-900 px-6 py-4">Project Name</th>
                  <th className="text-left text-sm font-semibold text-gray-900 px-6 py-4">Description</th>
                  <th className="text-left text-sm font-semibold text-gray-900 px-6 py-4">Members</th>
                  <th className="text-left text-sm font-semibold text-gray-900 px-6 py-4">Created</th>
                  <th className="text-left text-sm font-semibold text-gray-900 px-6 py-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((project) => {
                  const can = getPermissions(project.role);
                  const pinned = isPinned(project._id);
                  const members = getMemberCount(project);

                  return (
                    <tr key={project._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm">
                        {view === "trash" ? (
                          <span className="font-medium text-gray-900">{project.name}</span>
                        ) : (
                          <Link
                            to={`/projects/${project._id}`}
                            className="font-medium text-primary-600 hover:text-primary-700 hover:underline"
                          >
                            {project.name}
                            {project.archivedAt && <span className="ml-2 text-xs text-warning-700">(archived)</span>}
                          </Link>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 max-w-xs">
                        <p className="truncate">{project.description}</p>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary-600 px-2.5 py-0.5 text-xs font-medium text-white">
                          <Users size={12} /> {members ?? "—"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 whitespace-nowrap">
                        {timeAgo(project.createdAt)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {view !== "trash" && <button
                            type="button"
                            onClick={() => togglePin({ _id: project._id, name: project.name })}
                            title={pinned ? "Unpin from sidebar" : "Pin to sidebar"}
                            aria-label={pinned ? `Unpin ${project.name}` : `Pin ${project.name}`}
                            aria-pressed={pinned}
                            className={`${iconBtn} ${pinned ? "bg-primary-100 text-primary-700" : "bg-gray-100 text-gray-500 hover:bg-gray-200"}`}
                          >
                            <Pin size={15} fill={pinned ? "currentColor" : "none"} />
                          </button>}
                          {view !== "trash" && project.role === "admin" && (
                            <button
                              type="button"
                              onClick={() => handleArchive(project)}
                              title={project.archivedAt ? "Restore project" : "Archive project"}
                              aria-label={project.archivedAt ? `Restore ${project.name}` : `Archive ${project.name}`}
                              className={`${iconBtn} bg-warning-50 text-warning-700 hover:bg-warning-100`}
                            >
                              <Archive size={15} />
                            </button>
                          )}

                          {view !== "trash" && (can.editProject ? (
                            <Link
                              to={`/projects/${project._id}/edit`}
                              title="Edit project"
                              aria-label={`Edit ${project.name}`}
                              className={`${iconBtn} bg-primary-50 text-primary-600 hover:bg-primary-100`}
                            >
                              <Pencil size={15} />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              disabled
                              title={NO_PERMISSION_TEXT}
                              aria-label="Edit project"
                              className={`${iconBtn} bg-primary-50 text-primary-600`}
                            >
                              <Pencil size={15} />
                            </button>
                          ))}

                          {view === "trash" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleRestore(project)}
                                title="Restore project"
                                aria-label={`Restore ${project.name}`}
                                className={`${iconBtn} bg-primary-50 text-primary-600 hover:bg-primary-100`}
                              >
                                <RotateCcw size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(project)}
                                title="Delete project permanently"
                                aria-label={`Delete ${project.name} permanently`}
                                className={`${iconBtn} bg-error-50 text-error-600 hover:bg-error-100`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(project)}
                              disabled={!can.deleteProject}
                              title={!can.deleteProject ? NO_PERMISSION_TEXT : "Move project to trash"}
                              aria-label={`Move ${project.name} to trash`}
                              className={`${iconBtn} bg-error-50 text-error-600 hover:bg-error-100`}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pagination.totalCount > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-gray-500">
            Showing {(pagination.page - 1) * pagination.limit + 1}–
            {Math.min(pagination.page * pagination.limit, pagination.totalCount)} of {pagination.totalCount}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={loading || pagination.page <= 1}
              className="btn-secondary"
              aria-label="Previous page"
            >
              <ChevronLeft size={16} /> Previous
            </button>
            <span className="text-sm text-gray-600">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={loading || pagination.page >= pagination.totalPages}
              className="btn-secondary"
              aria-label="Next page"
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={deleteTarget?.deletedAt ? "Delete project permanently?" : "Move project to trash?"}
        message={deleteTarget?.deletedAt
          ? `"${deleteTarget?.name || "This project"}" and all its tasks, comments, attachments, members, and notes will be permanently removed. This cannot be undone.`
          : `"${deleteTarget?.name || "This project"}" will be moved to trash and can be restored for 30 days.`}
        confirmLabel={deleteTarget?.deletedAt ? "Delete permanently" : "Move to trash"}
      />
    </div>
  );
}
