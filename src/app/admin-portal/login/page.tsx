"use client";

import { Lock, ShieldCheck, User } from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        setLoading(false);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-[#EEF2F6] dark:bg-[#020d1a] p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 p-7 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto size-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-600/30">
            <ShieldCheck className="size-6" />
          </div>
          <h1 className="text-xl font-black text-dark dark:text-white">
            Badhon Super Admin
          </h1>
          <p className="text-xs text-dark-5 dark:text-dark-6">
            Manage Universities, Units, and Unit Presidents
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3.5 py-2.5 text-xs font-bold text-rose-600 dark:text-rose-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-dark dark:text-white mb-1.5">
              Admin Username
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 pl-9 pr-3.5 py-2.5 text-xs text-dark dark:text-white outline-none focus:border-rose-600"
              />
              <User className="size-4 text-dark-5 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-dark dark:text-white mb-1.5">
              Password
            </label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 pl-9 pr-3.5 py-2.5 text-xs text-dark dark:text-white outline-none focus:border-rose-600"
              />
              <Lock className="size-4 text-dark-5 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 py-3 text-xs font-black text-white shadow-md transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Signing in..." : "Sign In to Admin Portal"}
          </button>
        </form>
      </div>
    </main>
  );
}
