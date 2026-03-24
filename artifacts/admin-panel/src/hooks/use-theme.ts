import { useState, useEffect } from "react";

const STORAGE_KEY = "cd_admin_theme";

function applyTheme(dark: boolean) {
  if (dark) {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
}

export function initTheme() {
  const stored = localStorage.getItem(STORAGE_KEY);
  applyTheme(stored === "dark");
}

export function useTheme() {
  const [isDark, setIsDark] = useState(() => localStorage.getItem(STORAGE_KEY) === "dark");

  useEffect(() => {
    applyTheme(isDark);
  }, [isDark]);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY, next ? "dark" : "light");
      applyTheme(next);
      return next;
    });
  };

  return { isDark, toggleTheme };
}
