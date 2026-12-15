"use client";

import { AdminShell } from "@/components/Admin/AdminShell";
import { useDialog } from "@/components/ui/dialog-provider";
import { Globe, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useMemo, useState } from "react";

interface UniversityRow {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  isActive: boolean;
  _count?: { units: number; users: number; donors: number; bloodRequests: number };
}

export default function AdminUniversitiesPage() {
  const router = useRouter();
  const { showAlert, showConfirm } = useDialog();
  const [universities, setUniversities] = useState<UniversityRow[]>([]);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", shortName: "", slug: "" });

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/universities", { cache: "no-store" });
    if (res.status === 401) {
      router.push("/login");
      return;
    }
    const data = await res.json();
    setUniversities(data.universities || []);
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return universities;
    return universities.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.shortName.toLowerCase().includes(q) ||
        u.slug.toLowerCase().includes(q),
    );
  }, [universities, search]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ name: "", shortName: "", slug: "" });
    setShowModal(true);
  };

  const openEdit = (uni: UniversityRow) => {
    setEditingId(uni.id);
    setForm({ name: uni.name, shortName: uni.shortName, slug: uni.slug });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/universities", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
    });
    const data = await res.json();
    if (!res.ok) {
      void showAlert(data.error || "Failed to save university", "Error");
      return;
    }
    setShowModal(false);
    setEditingId(null);
    setForm({ name: "", shortName: "", slug: "" });
    await load();
  };

  const handleToggle = async (uni: UniversityRow) => {
    await fetch("/api/admin/universities", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: uni.id, isActive: !uni.isActive }),
    });
    await load();
  };

  const handleDelete = async (uni: UniversityRow) => {
    const ok = await showConfirm(
      `Delete "${uni.name}"? This will remove all its units.`,
      "Delete University",
    );
    if (!ok) return;
    const res = await fetch(`/api/admin/universities?id=${encodeURIComponent(uni.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      void showAlert(data.error || "Failed to delete university", "Error");
      return;
    }
    await load();
  };

  return (
    <AdminShell
      title="Universities"
      subtitle="Manage university tenants and their subdomain slugs"
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer"
        >
          <Plus className="size-4" />
          <span>Add University</span>
        </button>
      }
    >
      <div className="space-y-4">
        <div className="relative max-w-sm">
          <Search className="size-4 text-dark-5 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search universities or slugs..."
            className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-white dark:bg-dark-2 pl-9 pr-3.5 py-2 text-xs outline-none focus:border-rose-600"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((uni) => (
            <div
              key={uni.id}
              className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-5 shadow-xs flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="inline-block text-[10px] font-black px-2 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    {uni.shortName}
                  </span>
                  <h3 className="font-bold text-sm mt-1.5">{uni.name}</h3>
                  <p className="text-[11px] text-dark-5 dark:text-dark-6 font-mono flex items-center gap-1 mt-1">
                    <Globe className="size-3 shrink-0" />
                    <span className="truncate">{uni.slug}.badhon.ml204.online</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggle(uni)}
                    className={`text-[10px] font-bold px-2.5 py-1 rounded-full cursor-pointer ${
                      uni.isActive
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                        : "bg-gray-2 text-dark-5"
                    }`}
                  >
                    {uni.isActive ? "Active" : "Disabled"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(uni)}
                    title="Edit university"
                    className="p-1.5 rounded-lg text-dark-5 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(uni)}
                    title="Delete university"
                    className="p-1.5 rounded-lg text-dark-5 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-stroke dark:border-dark-3 flex items-center justify-between text-xs">
                <span className="text-dark-5 dark:text-dark-6">
                  <strong>{uni._count?.units ?? 0}</strong> units •{" "}
                  <strong>{uni._count?.users ?? 0}</strong> members
                </span>
                <div className="flex items-center gap-3">
                  <Link
                    href={`/units?universityId=${uni.id}`}
                    className="font-bold text-rose-600 hover:underline"
                  >
                    Units →
                  </Link>
                  <Link
                    href={`/users?universityId=${uni.id}`}
                    className="font-bold text-blue-600 hover:underline"
                  >
                    People →
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">
                {editingId ? "Edit University" : "Add University"}
              </h2>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="size-4 text-dark-5" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">University Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Jahangirnagar University"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1">Short Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. JU"
                  value={form.shortName}
                  onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Subdomain Slug</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. ju"
                  value={form.slug}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                    })
                  }
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <p className="text-[11px] text-dark-5">
              Portal URL: <strong className="font-mono">{form.slug || "slug"}.badhon.ml204.online</strong>
            </p>
            <button
              type="submit"
              className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {editingId ? "Save Changes" : "Create University"}
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
