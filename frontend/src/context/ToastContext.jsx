import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { CircleCheck, CircleX, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const push = useCallback((type, message) => {
    const id = ++nextId.current;
    setToasts((current) => [...current, { id, type, message }]);
    timers.current.set(id, setTimeout(() => dismiss(id), 4000));
  }, [dismiss]);

  useEffect(() => () => {
    for (const timer of timers.current.values()) clearTimeout(timer);
    timers.current.clear();
  }, []);

  const toast = useMemo(
    () => ({
      success: (message) => push("success", message),
      error: (message) => push("error", message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        aria-relevant="additions"
        className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-3"
      >
        {toasts.map((item) => {
          const isSuccess = item.type === "success";
          const Icon = isSuccess ? CircleCheck : CircleX;
          return (
            <div
              key={item.id}
              role={isSuccess ? "status" : "alert"}
              aria-atomic="true"
              className={`pointer-events-auto flex items-start gap-3 rounded-lg border bg-white p-4 shadow-lg ${
                isSuccess ? "border-success-200 text-success-800" : "border-error-200 text-error-800"
              }`}
            >
              <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 flex-shrink-0 ${isSuccess ? "text-success-600" : "text-error-600"}`} />
              <p className="min-w-0 flex-1 text-sm">{item.message}</p>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error("useToast must be used within ToastProvider");
  return toast;
}
