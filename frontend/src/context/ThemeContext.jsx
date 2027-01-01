import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "app-theme";
const ThemeContext = createContext(null);

const readPreference = () => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return ["light", "dark", "system"].includes(stored) ? stored : "system";
  } catch (error) {
    console.warn("Theme preference could not be read from local storage", error);
    return "system";
  }
};

export function ThemeProvider({ children }) {
  const [preference, setPreferenceState] = useState(readPreference);
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const isDark = preference === "dark" || (preference === "system" && systemDark);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = (event) => setSystemDark(event.matches);
    media.addEventListener("change", updateSystemTheme);
    return () => media.removeEventListener("change", updateSystemTheme);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  }, [isDark]);

  const setPreference = useCallback((nextPreference) => {
    if (!["light", "dark", "system"].includes(nextPreference)) {
      throw new Error("Theme preference must be light, dark, or system");
    }
    setPreferenceState(nextPreference);
    try {
      localStorage.setItem(STORAGE_KEY, nextPreference);
    } catch (error) {
      console.warn("Theme preference could not be saved to local storage", error);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(isDark ? "light" : "dark");
  }, [isDark, setPreference]);

  const value = useMemo(
    () => ({ preference, isDark, setPreference, toggleTheme }),
    [preference, isDark, setPreference, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside <ThemeProvider>");
  return context;
}
