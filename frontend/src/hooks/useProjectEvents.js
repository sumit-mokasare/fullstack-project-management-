import { useEffect, useRef } from "react";
import { API_BASE_URL, api } from "@/lib/api";

export function useProjectEvents(projectId, onUpdate) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (!projectId) return undefined;

    let active = true;
    let controller;

    const connect = async () => {
      while (active) {
        const token = api.getToken();
        if (!token) return;
        controller = new AbortController();

        try {
          const response = await fetch(`${API_BASE_URL}/events/${projectId}`, {
            headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
            credentials: "include",
            signal: controller.signal,
          });
          if (response.status === 401) {
            await api.get("/userAuth/Profile");
            continue;
          }
          if (response.status === 403) return;
          if (!response.ok || !response.body) {
            throw new Error(`Project event stream failed with HTTP ${response.status}`);
          }

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          while (active) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const messages = buffer.split("\n\n");
            buffer = messages.pop() || "";
            for (const message of messages) {
              if (message.startsWith("event: project.changed")) onUpdateRef.current();
            }
          }
        } catch (error) {
          if (!active || error.name === "AbortError") return;
          console.error("Project event stream disconnected; retrying.", error);
        }

        if (active) await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    };

    connect();
    return () => {
      active = false;
      controller?.abort();
    };
  }, [projectId]);
}
