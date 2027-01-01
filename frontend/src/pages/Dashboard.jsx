import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FolderKanban,
  Plus,
  Users,
  CheckSquare,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { FullPageSpinner } from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import Badge from "@/components/ui/Badge";

export default function Dashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchProjects = async () => {
    setLoading(true);
    setError("");
    const [projectsRes, dashboardRes] = await Promise.all([
      api.get("/project/getProject?page=1&limit=6"),
      api.get("/dashboard"),
    ]);
    setLoading(false);
    if (projectsRes.success && dashboardRes.success) {
      setProjects(projectsRes.data?.projects || []);
      setDashboard(dashboardRes.data);
    } else {
      setError(
        projectsRes.success
          ? dashboardRes.message || "Failed to load dashboard"
          : projectsRes.message || "Failed to load projects",
      );
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  if (loading) return <FullPageSpinner label="Loading your projects..." />;
  if (error) return <ErrorState message={error} onRetry={fetchProjects} />;

  const formatDueDate = (date) =>
    new Date(`${date.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    });
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = user?.fullname?.trim().split(/\s+/)[0] || user?.username || "there";
  const statusItems = [
    { label: "To do", count: dashboard.tasksByStatus.todo, dot: "bg-gray-400", text: "text-gray-500" },
    { label: "In progress", count: dashboard.tasksByStatus.in_progress, dot: "bg-primary-600", text: "text-primary-600" },
    { label: "Completed", count: dashboard.tasksByStatus.done, dot: "bg-success-600", text: "text-success-600" },
  ];
  const totalTasks = statusItems.reduce((total, item) => total + item.count, 0);

  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-gray-900 sm:text-3xl">
            {greeting}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-gray-500">Here's what's happening across your projects.</p>
        </div>
        <Link to="/projects/create" className="btn-primary self-start sm:self-auto">
          <Plus size={18} /> New project
        </Link>
      </header>

      <section aria-label="Project overview" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Projects", count: dashboard.projectCount, icon: FolderKanban, iconStyle: "bg-primary-50 text-primary-700" },
          { label: "Managed by you", count: dashboard.adminProjectCount, icon: ShieldCheck, iconStyle: "bg-success-50 text-success-700" },
          { label: "Joined", count: dashboard.memberProjectCount, icon: Users, iconStyle: "bg-warning-50 text-warning-700" },
        ].map(({ label, count, icon: Icon, iconStyle }) => (
          <div key={label} className="card flex min-w-0 items-center gap-3 p-3 sm:gap-4 sm:p-4">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${iconStyle}`}>
              <Icon size={20} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm text-gray-600">{label}</p>
              <p className="mt-0.5 text-xl font-semibold leading-6 text-gray-900">{count}</p>
            </div>
          </div>
        ))}
        <div className="card flex min-w-0 items-center gap-3 p-3 sm:gap-4 sm:p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-gray-600 sm:h-11 sm:w-11">
            <Mail size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-sm text-gray-600">Email</p>
            {user?.isEmailVerified ? (
              <Badge variant="success" className="mt-0.5">Verified</Badge>
            ) : (
              <Badge variant="warning" className="mt-0.5">Unverified</Badge>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-5">
        <section aria-labelledby="my-work-heading" className="card overflow-hidden lg:col-span-3">
          <div className="flex items-start justify-between gap-3 px-5 pt-5">
            <div>
              <h2 id="my-work-heading" className="text-lg font-semibold text-gray-900">My work</h2>
              <p className="mt-0.5 text-sm text-gray-600">Your assigned tasks and upcoming deadlines.</p>
            </div>
            {dashboard.overdueTaskCount > 0 && (
              <Badge variant="warning" className="shrink-0">
                <CircleAlert size={13} /> {dashboard.overdueTaskCount} overdue
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 px-5 pb-3 pt-4 sm:gap-3">
            {statusItems.map(({ label, count, dot, text }) => (
              <div key={label} className="min-w-0 rounded-xl bg-gray-50 p-3 sm:p-4">
                <p className="text-2xl font-semibold leading-7 text-gray-900">{count}</p>
                <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-gray-600">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
                  <span className={text}>{label}</span>
                </p>
              </div>
            ))}
          </div>

          <div className="px-5 pb-4">
            <div
              className="flex h-2 overflow-hidden rounded-full bg-gray-100"
              role="img"
              aria-label={`Task progress: ${dashboard.tasksByStatus.done} of ${totalTasks} tasks completed`}
            >
              {totalTasks > 0 && statusItems.map(({ label, count, dot }) => (
                <span
                  key={label}
                  className={`${dot} h-full transition-all`}
                  style={{ width: `${(count / totalTasks) * 100}%` }}
                />
              ))}
            </div>
          </div>

          <div className="border-t border-gray-200 px-5 py-4">
            <h3 className="text-sm font-semibold text-gray-900">Due in the next 7 days</h3>
            {dashboard.upcomingTasks.length === 0 ? (
              <div className="flex min-h-28 flex-col items-center justify-center py-4 text-center">
                <CircleCheck size={28} className="text-success-600" aria-hidden="true" />
                <p className="mt-2 font-semibold text-gray-900">You're all caught up</p>
                <p className="mt-0.5 text-sm text-gray-600">No assigned tasks due this week.</p>
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-gray-200">
                {dashboard.upcomingTasks.map((task) => (
                  <li key={task._id}>
                    <Link
                      to={`/projects/${task.project._id}/tasks/${task._id}`}
                      className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-gray-50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-gray-900">{task.title}</span>
                        <span className="mt-1 block truncate text-xs text-gray-600">{task.project.name}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-sm text-gray-600">
                        <CalendarDays size={15} /> {formatDueDate(task.dueDate)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section aria-labelledby="projects-heading" className="card overflow-hidden lg:col-span-2">
          <div className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4">
            <div>
              <h2 id="projects-heading" className="text-lg font-semibold text-gray-900">Your projects</h2>
              <p className="mt-0.5 text-sm text-gray-600">Recently updated.</p>
            </div>
            {dashboard.projectCount > projects.length && (
              <Link to="/projects" className="shrink-0 text-sm font-medium text-primary-600 hover:underline">
                View all
              </Link>
            )}
          </div>
          {projects.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <FolderKanban size={28} className="mx-auto text-gray-400" />
              <p className="mt-2 font-medium text-gray-900">No projects yet</p>
              <Link to="/projects/create" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:underline">
                <Plus size={16} /> Create a project
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-gray-200">
              {projects.map((project) => (
                <li key={project._id}>
                  <Link
                    to={`/projects/${project._id}`}
                    className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-gray-50"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50">
                      <FolderKanban className="h-5 w-5 text-primary-700" />
                    </div>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-gray-900 group-hover:text-primary-600">
                        {project.name}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-gray-600">
                        {project.description || "No description"}
                      </span>
                    </span>
                    <Badge variant={project.role === "admin" ? "primary" : "default"} className="shrink-0">
                      {project.role}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
