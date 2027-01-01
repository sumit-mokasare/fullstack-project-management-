import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "@/components/ui/Badge";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const toDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const taskDateKey = (dueDate) => (dueDate ? dueDate.slice(0, 10) : "");

export default function ProjectCalendar({ tasks, projectId }) {
  const [month, setMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });

  const monthTasks = useMemo(
    () =>
      tasks
        .filter((task) => {
          if (!task.dueDate) return false;
          const due = taskDateKey(task.dueDate);
          return due.startsWith(`${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`);
        })
        .sort((a, b) => taskDateKey(a.dueDate).localeCompare(taskDateKey(b.dueDate))),
    [tasks, month],
  );

  const tasksByDate = useMemo(
    () =>
      tasks.reduce((grouped, task) => {
        if (!task.dueDate) return grouped;
        const key = taskDateKey(task.dueDate);
        grouped.set(key, [...(grouped.get(key) || []), task]);
        return grouped;
      }, new Map()),
    [tasks],
  );

  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - firstDay.getDay());

  const calendarDays = Array.from(
    { length: 42 },
    (_, index) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index),
  );

  const monthLabel = month.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const moveMonth = (offset) => {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  };

  const renderTaskLink = (task, compact = false) => (
    <Link
      key={task._id}
      to={`/projects/${projectId}/tasks/${task._id}`}
      title={task.title}
      className={`block truncate rounded px-1.5 py-1 text-left text-primary-700 hover:bg-primary-100 ${
        compact ? "text-xs" : "text-sm"
      }`}
    >
      {task.title}
    </Link>
  );

  return (
    <section className="card p-4 sm:p-6" aria-label="Project task calendar">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-gray-900">{monthLabel}</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => moveMonth(-1)}
            aria-label="Previous month"
            className="btn-secondary !p-2"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}
            className="btn-secondary px-3 text-sm"
          >
            Today
          </button>
          <button type="button" onClick={() => moveMonth(1)} aria-label="Next month" className="btn-secondary !p-2">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="hidden md:block">
        <div className="grid grid-cols-7 border-l border-t border-gray-200">
          {weekdays.map((day) => (
            <div
              key={day}
              className="border-b border-r border-gray-200 bg-gray-50 px-2 py-2 text-center text-xs font-semibold text-gray-500"
            >
              {day}
            </div>
          ))}
          {calendarDays.map((day) => {
            const dayTasks = tasksByDate.get(toDateKey(day)) || [];
            const isCurrentMonth = day.getMonth() === month.getMonth();
            return (
              <div
                key={toDateKey(day)}
                className={`min-h-28 border-b border-r border-gray-200 p-1.5 ${
                  isCurrentMonth ? "bg-white" : "bg-gray-50 text-gray-400"
                }`}
              >
                <span className="mb-1 block px-1 text-xs">{day.getDate()}</span>
                <div className="space-y-0.5">
                  {dayTasks.slice(0, 3).map((task) => renderTaskLink(task, true))}
                  {dayTasks.length > 3 && <p className="px-1.5 text-xs text-gray-500">+{dayTasks.length - 3} more</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="md:hidden">
        {monthTasks.length === 0 ? (
          <div className="py-10 text-center">
            <CalendarDays className="mx-auto h-8 w-8 text-gray-400" aria-hidden="true" />
            <p className="mt-2 text-sm text-gray-500">No tasks are due this month.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {monthTasks.map((task) => (
              <li key={task._id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  {renderTaskLink(task)}
                  <span className="ml-1 text-xs text-gray-500">{taskDateKey(task.dueDate)}</span>
                </span>
                <Badge
                  variant={task.status === "done" ? "success" : task.status === "in_progress" ? "warning" : "default"}
                >
                  {task.status.replace("_", " ")}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
