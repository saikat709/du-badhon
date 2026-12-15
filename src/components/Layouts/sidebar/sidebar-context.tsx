"use client";

import { useIsMobile } from "@/hooks/use-mobile";
import { createContext, useContext, useEffect, useState } from "react";

type SidebarState = "expanded" | "collapsed";

type SidebarContextType = {
  state: SidebarState;
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SIDEBAR_STORAGE_KEY = "badhon_sidebar_open_v1";

const SidebarContext = createContext<SidebarContextType | null>(null);

export function useSidebarContext() {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebarContext must be used within a SidebarProvider");
  }
  return context;
}

export function SidebarProvider({
  children,
  defaultOpen = true,
}: {
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const isMobile = useIsMobile();
  const [openOverride, setOpenOverride] = useState<boolean | null>(null);

  const isOpen = isMobile
    ? openOverride !== null
      ? openOverride
      : false
    : openOverride !== null
      ? openOverride
      : defaultOpen;

  function setIsOpen(open: boolean) {
    setOpenOverride(open);
    if (!isMobile) {
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(open));
        document.cookie = `badhon_sidebar_open=${open}; path=/; max-age=31536000; SameSite=Lax`;
      } catch {
        // ignore storage errors
      }
    }
  }

  function toggleSidebar() {
    setIsOpen(!isOpen);
  }

  return (
    <SidebarContext.Provider
      value={{
        state: isOpen ? "expanded" : "collapsed",
        isOpen,
        setIsOpen,
        isMobile,
        toggleSidebar,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}
