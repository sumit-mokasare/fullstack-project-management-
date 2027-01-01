import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Search, X } from "lucide-react";
import { api } from "@/lib/api";

export default function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState({ projects: [], tasks: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
    else {
      setQuery("");
      setError("");
    }
  }, [open]);

  useEffect(() => {
    const term = query.trim();
    if (!open || term.length < 2) {
      setResults({ projects: [], tasks: [] });
      setLoading(false);
      setError("");
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError("");
    const timeout = setTimeout(async () => {
      const response = await api.get(`/search?q=${encodeURIComponent(term)}`);
      if (!active) return;
      setLoading(false);
      if (response.success) {
        setResults(response.data || { projects: [], tasks: [] });
      } else {
        setError(response.message || "Search could not be completed.");
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [open, query, retry]);

  const close = () => setOpen(false);

  return (
    <>
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-500 shadow-sm hover:border-primary-300 hover:text-gray-700"
        >
          <Search size={16} aria-hidden="true" />
          <span>Search</span>
          <kbd className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-xs">Ctrl K</kbd>
        </button>
      </div>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center bg-gray-950/40 px-4 pt-[12vh]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="global-search-heading"
            className="w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl"
          >
            <h2 id="global-search-heading" className="sr-only">
              Search projects and tasks
            </h2>
            <div className="flex items-center gap-3 border-b border-gray-100 px-4">
              <Search size={20} className="shrink-0 text-gray-400" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search projects and tasks..."
                aria-label="Search projects and tasks"
                className="h-14  min-w-0 flex-1 text-base outline-none bg-transparent"
              />
              <button
                type="button"
                onClick={close}
                aria-label="Close search"
                className="rounded p-1 text-gray-400 hover:bg-gray-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto p-3" aria-live="polite">
              {query.trim().length < 2 ? (
                <p className="px-3 py-6 text-sm text-gray-500">Enter at least two characters to search.</p>
              ) : loading ? (
                <p className="px-3 py-6 text-sm text-gray-500">Searching...</p>
              ) : error ? (
                <div className="flex items-center justify-between gap-3 px-3 py-5">
                  <p role="alert" className="text-sm text-error-700">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={() => setRetry((value) => value + 1)}
                    className="btn-secondary text-sm"
                  >
                    Retry
                  </button>
                </div>
              ) : results.projects.length === 0 && results.tasks.length === 0 ? (
                <p className="px-3 py-6 text-sm text-gray-500">No matching projects or tasks.</p>
              ) : (
                <div className="space-y-3">
                  {results.projects.length > 0 && (
                    <section aria-label="Projects">
                      <h3 className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-400">
                        Projects
                      </h3>
                      {results.projects.map((project) => (
                        <Link
                          key={project.id}
                          to={project.url}
                          onClick={close}
                          className="block rounded-lg px-3 py-2 hover:bg-gray-50 focus:bg-gray-50 focus:outline-none"
                        >
                          <span className="block text-sm font-medium text-gray-900">{project.title}</span>
                          <span className="block truncate text-xs text-gray-500">{project.description}</span>
                        </Link>
                      ))}
                    </section>
                  )}
                  {results.tasks.length > 0 && (
                    <section aria-label="Tasks">
                      <h3 className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-gray-400">Tasks</h3>
                      {results.tasks.map((task) => (
                        <Link
                          key={task.id}
                          to={task.url}
                          onClick={close}
                          className="block rounded-lg px-3 py-2 hover:bg-gray-50 focus:bg-gray-50 focus:outline-none"
                        >
                          <span className="block text-sm font-medium text-gray-900">{task.title}</span>
                          <span className="block truncate text-xs text-gray-500">
                            {task.projectName} · {task.description}
                          </span>
                        </Link>
                      ))}
                    </section>
                  )}
                </div>
              )}
            </div>
            <p className="border-t border-gray-100 px-4 py-2 text-xs text-gray-400">
              Search is limited to projects you belong to. Press Escape to close.
            </p>
          </section>
        </div>
      )}
    </>
  );
}
