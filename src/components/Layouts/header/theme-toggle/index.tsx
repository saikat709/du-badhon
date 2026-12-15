"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

export function ThemeToggleSwitch() {
  const { setTheme, resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  if (!mounted) {
    return (
      <span
        aria-hidden
        className="inline-flex size-9 sm:size-10 rounded-full border border-stroke bg-gray-1 dark:border-dark-3 dark:bg-[#020D1A] shrink-0"
      />
    );
  }

  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      title={`Switch to ${isDark ? "light" : "dark"} mode`}
      className="inline-flex size-9 sm:size-10 items-center justify-center rounded-full border border-stroke bg-gray-1 text-dark hover:bg-gray-2 dark:border-dark-3 dark:bg-[#020D1A] dark:text-white dark:hover:bg-dark-3 outline-1 outline-primary focus-visible:outline transition active:scale-95 shrink-0 cursor-pointer"
    >
      {isDark ? (
        <Sun className="size-4 text-amber-400 transition-transform duration-200" />
      ) : (
        <Moon className="size-4 text-dark-5 transition-transform duration-200" />
      )}
    </button>
  );
}
