"use client";

import { AdminShell } from "@/components/Admin/AdminShell";
import { useDialog } from "@/components/ui/dialog-provider";
import { CheckCircle2, ChevronDown, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";

interface UniversityOption {
  id: string;
  name: string;
  shortName: string;
}

interface UnitOption {
  id: string;
  name: string;
  shortName: string;
  universityId: string;
}

interface UserRow {
  id: string;
  username: string;
  name: string;
  phone: string;
  department: string;
  hallUnit: string;
  universityId: string | null;
  unitId: string | null;
  role: string;
  isActive: boolean;
  university?: { shortName: string } | null;
  unit?: { id: string; name: string } | null;
}

const ROLES = [
  "PRESIDENT",
  "GENERAL_SECRETARY",
  "UNIT_COORDINATOR",
  "ORGANIZING_SECRETARY",
  "OFFICE_SECRETARY",
  "VOLUNTEER",
];

function AdminUsersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showAlert, showConfirm } = useDialog();

  const [universities, setUniversities] = useState<UniversityOption[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);

  const [uniFilter, setUniFilter] = useState(searchParams.get("universityId") || "all");
  const [unitFilter, setUnitFilter] = useState(searchParams.get("unitId") || "all");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    universityId: "",
    unitId: "",
    name: "",
    username: "",
    phone: "",
    password: "",
    department: "",
    role: "PRESIDENT",
  });

  const load = useCallback(async () => {
    const [uRes, unRes, usrRes] = await Promise.all([
      fetch("/api/admin/universities", { cache: "no-store" }),
      fetch("/api/admin/units", { cache: "no-store" }),
      fetch("/api/admin/users", { cache: "no-store" }),
    ]);
    if (uRes.status === 401) {
      router.push("/login");
      return;
    }
    const [uData, unData, usrData] = await Promise.all([
      uRes.json(),
      unRes.json(),
      usrRes.json(),
    ]);
    const unis: UniversityOption[] = uData.universities || [];
    setUniversities(unis);
    setUnits(unData.units || []);
    setUsers(usrData.users || []);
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

  const unitsForForm = useMemo(
    () => units.filter((u) => u.universityId === form.universityId),
    [units, form.universityId],
  );

  useEffect(() => {
    if (unitsForForm.length > 0 && !unitsForForm.some((u) => u.id === form.unitId)) {
      setForm((p) => ({ ...p, unitId: unitsForForm[0].id }));
    }
  }, [unitsForForm, form.unitId]);

  const filterUnits = useMemo(
    () => (uniFilter === "all" ? units : units.filter((u) => u.universityId === uniFilter)),
    [units, uniFilter],
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (uniFilter !== "all" && u.universityId !== uniFilter) return false;
      if (unitFilter !== "all" && u.unitId !== unitFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.username.toLowerCase().includes(q) &&
        !u.phone.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, uniFilter, unitFilter, search]);

  const openCreate = () => {
    setEditingId(null);
    const defaultUni = uniFilter !== "all" ? uniFilter : universities[0]?.id || "";
    const defaultUnit =
      unitFilter !== "all"
        ? unitFilter
        : units.find((u) => u.universityId === defaultUni)?.id || "";
    setForm({
      universityId: defaultUni,
      unitId: defaultUnit,
      name: "",
      username: "",
      phone: "",
      password: "",
      department: "",
      role: "PRESIDENT",
    });
    setShowModal(true);
  };

  const openEdit = (usr: UserRow) => {
    setEditingId(usr.id);
    setForm({
      universityId: usr.universityId || universities[0]?.id || "",
      unitId: usr.unitId || "",
      name: usr.name,
      username: usr.username,
      phone: usr.phone,
      password: "",
      department: usr.department || "",
      role: usr.role,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingId ? { id: editingId, ...form } : form),
    });
    const data = await res.json();
    if (!res.ok) {
      void showAlert(data.error || "Failed to save user", "Error");
      return;
    }
    setShowModal(false);
    setEditingId(null);
    await load();
  };

  const handleToggle = async (usr: UserRow) => {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: usr.id, isActive: !usr.isActive }),
    });
    await load();
  };

  const handleDelete = async (usr: UserRow) => {
    const ok = await showConfirm(`Delete user "${usr.name}" (@${usr.username})?`, "Delete User");
    if (!ok) return;
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(usr.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const data = await res.json();
      void showAlert(data.error || "Failed to delete user", "Error");
      return;
    }
    await load();
  };

  return (
    <AdminShell
      title="People & Presidents"
      subtitle="Manage unit presidents and members across universities"
      action={
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm cursor-pointer"
        >
          <Plus className="size-4" />
          <span>Add President / Member</span>
        </button>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="size-4 text-dark-5 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, username, phone..."
              className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-white dark:bg-dark-2 pl-9 pr-3.5 py-2 text-xs outline-none focus:border-rose-600"
            />
          </div>

          <div className="relative">
            <select
              value={uniFilter}
              onChange={(e) => {
                setUniFilter(e.target.value);
                setUnitFilter("all");
              }}
              className="w-full appearance-none rounded-xl border border-stroke dark:border-dark-3 bg-white dark:bg-dark-2 pl-3.5 pr-9 py-2 text-xs font-semibold outline-none cursor-pointer"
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

          <div className="relative">
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="w-full appearance-none rounded-xl border border-stroke dark:border-dark-3 bg-white dark:bg-dark-2 pl-3.5 pr-9 py-2 text-xs font-semibold outline-none cursor-pointer"
            >
              <option value="all">All Units</option>
              {filterUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            <ChevronDown className="size-3.5 text-dark-5 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 shadow-xs divide-y divide-stroke dark:divide-dark-3 overflow-hidden">
          {filteredUsers.map((usr) => (
            <div
              key={usr.id}
              className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold">{usr.name}</span>
                  <span className="text-[11px] font-mono text-dark-5">@{usr.username}</span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                    {usr.role}
                  </span>
                </div>
                <p className="text-[11px] text-dark-5 dark:text-dark-6 mt-0.5">
                  {usr.university?.shortName || "—"} • {usr.unit?.name || usr.hallUnit} •{" "}
                  <span className="font-mono">{usr.phone}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggle(usr)}
                  className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full cursor-pointer ${
                    usr.isActive
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-gray-2 text-dark-5"
                  }`}
                >
                  <CheckCircle2 className="size-3" />
                  <span>{usr.isActive ? "Active" : "Disabled"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(usr)}
                  title="Edit user"
                  className="p-1.5 rounded-lg text-dark-5 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(usr)}
                  title="Delete user"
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
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 p-6 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">
                {editingId ? "Edit User" : "Add Unit President / Member"}
              </h2>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="size-4 text-dark-5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <label className="block text-[11px] font-bold mb-1">Unit</label>
                <select
                  required
                  value={form.unitId}
                  onChange={(e) => setForm({ ...form, unitId: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                >
                  {unitsForForm.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  {editingId ? "New Password (optional)" : "Password"}
                </label>
                <input
                  type="password"
                  required={!editingId}
                  placeholder={editingId ? "Leave blank to keep" : ""}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold mb-1">Phone</label>
                <input
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Department</label>
                <input
                  type="text"
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {editingId ? "Save Changes" : "Create Account"}
            </button>
          </form>
        </div>
      )}
    </AdminShell>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense>
      <AdminUsersContent />
    </Suspense>
  );
}
