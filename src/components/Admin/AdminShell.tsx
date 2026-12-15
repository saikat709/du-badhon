"use client";

import { ThemeToggleSwitch } from "@/components/Layouts/header/theme-toggle";
import {
  Building2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useState } from "react";

const ADMIN_NAV = [
  { label: "Overview", href: "/", match: ["/", "/admin-portal"], icon: LayoutDashboard },
  { label: "Universities", href: "/universities", match: ["/universities", "/admin-portal/universities"], icon: GraduationCap },
  { label: "Units", href: "/units", match: ["/units", "/admin-portal/units"], icon: Building2 },
  { label: "People & Presidents", href: "/users", match: ["/users", "/admin-portal/users"], icon: Users },
];

export function AdminShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-[#EEF2F6] dark:bg-[#020d1a] text-dark dark:text-white">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-stroke dark:border-dark-3 bg-white dark:bg-[#020d1a] flex flex-col justify-between p-4 transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-stroke dark:border-dark-3">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="size-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-sm">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <p className="text-sm font-black leading-tight">Badhon Admin</p>
                <p className="text-[10px] text-dark-5 dark:text-dark-6">Super-Admin Console</p>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-dark-5 hover:bg-gray-1 dark:hover:bg-dark-3"
            >
              <X className="size-4" />
            </button>
          </div>

          <nav className="space-y-1">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const isActive = item.match.includes(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition ${
                    isActive
                      ? "bg-rose-600 text-white shadow-sm"
                      : "text-dark-5 dark:text-dark-6 hover:bg-gray-1 dark:hover:bg-dark-3 hover:text-dark dark:hover:text-white"
                  }`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 rounded-xl border border-stroke dark:border-dark-3 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
        >
          <LogOut className="size-4" />
          <span>Sign Out</span>
        </button>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-dark-3 bg-white/95 dark:bg-dark-2/95 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-stroke dark:border-dark-3"
            >
              <Menu className="size-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-black truncate">{title}</h1>
              {subtitle && (
                <p className="text-[11px] text-dark-5 dark:text-dark-6 truncate">{subtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {action}
            <ThemeToggleSwitch />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-6xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
