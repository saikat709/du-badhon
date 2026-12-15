"use client";

import { AdminShell } from "@/components/Admin/AdminShell";
import { useDialog } from "@/components/ui/dialog-provider";
import { ChevronDown, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";

interface UniversityOption {
  id: string;
  name: string;
  shortName: string;
}

interface UnitRow {
  id: string;
  name: string;
  shortName: string;
  universityId: string;
  isActive: boolean;
  university?: { id: string; name: string; shortName: string };
  _count?: { users: number; donors: number; bloodRequests: number };
}

function AdminUnitsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showAlert, showConfirm } = useDialog();

  const [universities, setUniversities] = useState<UniversityOption[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [uniFilter, setUniFilter] = useState(searchParams.get("universityId") || "all");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ universityId: "", name: "", shortName: "" });

  const load = useCallback(async () => {
    const [uRes, unRes] = await Promise.all([
      fetch("/api/admin/universities", { cache: "no-store" }),
      fetch("/api/admin/units", { cache: "no-store" }),
    ]);
    if (uRes.status === 401) {
      router.push("/login");
      return;
    }
    const [uData, unData] = await Promise.all([uRes.json(), unRes.json()]);
    const unis: UniversityOption[] = uData.universities || [];
    setUniversities(unis);
    setUnits(unData.units || []);
    if (unis.length > 0) {
      setForm((p) => ({
        ...p,
        universityId: p.universityId || (uniFilter !== "all" ? uniFilter : unis[0].id),
      }));
    }
  }, [router, uniFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter((u) => {
      if (uniFilter !== "all" && u.universityId !== uniFilter) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.shortName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [units, uniFilter, search]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      universityId: uniFilter !== "all" ? uniFilter : universities[0]?.id || "",
      name: "",
      shortName: "",
    });
    setShowModal(true);
  };

  const openEdit = (unit: UnitRow) => {
    setEditingId(unit.id);
    setForm({
      universityId: unit.universityId,
      name: unit.name,
      shortName: unit.shortName,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/units", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
    });
    const data = await res.json();
    if (!res.ok) {
      void showAlert(data.error || "Failed to save unit", "Error");
      return;
    }
    setShowModal(false);
    setEditingId(null);
    setForm((p) => ({ ...p, name: "", shortName: "" }));
    await load();
  };

  const handleDelete = async (unit: UnitRow) => {
    const ok = await showConfirm(`Delete unit "${unit.name}"?`, "Delete Unit");
    if (!ok) return;
    const res = await fetch(`/api/admin/units?id=${encodeURIComponent(unit.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      void showAlert(data.error || "Failed to delete unit", "Error");
      return;
    }
    await load();
  };

  return (
    <AdminShell
      title="Units"
      subtitle="Manage Badhon units within each university"
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer"
        >
          <Plus className="size-4" />
          <span>Add Unit</span>
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="size-4 text-dark-5 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search units..."
              className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-white dark:bg-dark-2 pl-9 pr-3.5 py-2 text-xs outline-none focus:border-rose-600"
            />
          </div>

          <div className="relative w-full sm:w-72">
            <select
              value={uniFilter}
              onChange={(e) => setUniFilter(e.target.value)}
              className="w-full appearance-none rounded-xl border border-stroke dark:border-dark-3 bg-white dark:bg-dark-2 pl-3.5 pr-9 py-2 text-xs font-semibold outline-none focus:border-rose-600 cursor-pointer"
            >
              <option value="all">All Universities</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.shortName} — {u.name}
                </option>
              ))}
            </select>
            <ChevronDown className="size-3.5 text-dark-5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 shadow-xs divide-y divide-stroke dark:divide-dark-3 overflow-hidden">
          {filtered.map((unit) => (
            <div
              key={unit.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <p className="font-bold">
                  {unit.name}{" "}
                  <span className="text-[11px] font-medium text-dark-5">({unit.shortName})</span>
                </p>
                <p className="text-[11px] text-dark-5 dark:text-dark-6">
                  {unit.university?.name} • <strong>{unit._count?.users ?? 0}</strong> members •{" "}
                  <strong>{unit._count?.donors ?? 0}</strong> donors •{" "}
                  <strong>{unit._count?.bloodRequests ?? 0}</strong> requests
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  href={`/users?universityId=${unit.universityId}&unitId=${unit.id}`}
                  className="font-bold text-rose-600 hover:underline"
                >
                  People →
                </Link>
                <button
                  type="button"
                  onClick={() => openEdit(unit)}
                  title="Edit unit"
                  className="p-1.5 rounded-lg text-dark-5 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(unit)}
                  title="Delete unit"
                  className="p-1.5 rounded-lg text-dark-5 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                </button>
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
              <h2 className="text-sm font-black">{editingId ? "Edit Unit" : "Add Unit"}</h2>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="size-4 text-dark-5" />
              </button>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">University</label>
              <select
                required
                value={form.universityId}
                onChange={(e) => setForm({ ...form, universityId: e.target.value })}
                className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
              >
                {universities.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.shortName} — {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Unit Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Titumir Hall"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Short Name</label>
              <input
                type="text"
                placeholder="e.g. Titumir"
                value={form.shortName}
                onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {editingId ? "Save Changes" : "Create Unit"}
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}

export default function AdminUnitsPage() {
  return (
    <Suspense>
      <AdminUnitsContent />
    </Suspense>
  );
}
