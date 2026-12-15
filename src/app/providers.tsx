"use client";

import { BadhonProvider } from "@/context/badhon-context";
import { DialogProvider } from "@/components/ui/dialog-provider";
import { ThemeProvider } from "next-themes";
import React from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      defaultTheme="light"
      attribute="class"
      enableSystem={false}
      storageKey="badhon-theme"
    >
      <DialogProvider>
        <BadhonProvider>{children}</BadhonProvider>
      </DialogProvider>
    </ThemeProvider>
  );
}
