"use client";

import { useDialog } from "@/components/ui/dialog-provider";
import {
  Building2,
  CheckCircle2,
  Globe,
  GraduationCap,
  LogOut,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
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

interface UnitRow {
  id: string;
  name: string;
  shortName: string;
  universityId: string;
  isActive: boolean;
  university?: { id: string; name: string; shortName: string; slug: string };
  _count?: { users: number; donors: number; bloodRequests: number };
}

interface UserRow {
  id: string;
  username: string;
  name: string;
  phone: string;
  studentId: string;
  department: string;
  hallUnit: string;
  universityId: string | null;
  unitId: string | null;
  role: string;
  isActive: boolean;
  university?: { name: string; shortName: string; slug: string } | null;
  unit?: { id: string; name: string; shortName: string } | null;
}

const ROLES = [
  "PRESIDENT",
  "GENERAL_SECRETARY",
  "UNIT_COORDINATOR",
  "ORGANIZING_SECRETARY",
  "OFFICE_SECRETARY",
  "VOLUNTEER",
];

export default function AdminPortalPage() {
  const router = useRouter();
  const { showAlert } = useDialog();
  const [activeTab, setActiveTab] = useState<"universities" | "units" | "users">("universities");

  const [universities, setUniversities] = useState<UniversityRow[]>([]);
  const [units, setUnits] = useState<UnitRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [selectedUniFilter, setSelectedUniFilter] = useState<string>("all");
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>("all");

  // Forms
  const [uniForm, setUniForm] = useState({ name: "", shortName: "", slug: "" });
  const [unitForm, setUnitForm] = useState({ universityId: "", name: "", shortName: "" });
  const [userForm, setUserForm] = useState({
    universityId: "",
    unitId: "",
    name: "",
    username: "",
    phone: "",
    password: "",
    studentId: "",
    department: "",
    role: "PRESIDENT",
  });

  const loadAll = useCallback(async () => {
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

    const unis: UniversityRow[] = uData.universities || [];
    const allUnits: UnitRow[] = unData.units || [];
    setUniversities(unis);
    setUnits(allUnits);
    setUsers(usrData.users || []);

    if (unis.length > 0) {
      setUnitForm((prev) => (prev.universityId ? prev : { ...prev, universityId: unis[0].id }));
      setUserForm((prev) => (prev.universityId ? prev : { ...prev, universityId: unis[0].id }));
    }
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const unitsForUserForm = useMemo(() => {
    return units.filter((u) => u.universityId === userForm.universityId);
  }, [units, userForm.universityId]);

  useEffect(() => {
    if (unitsForUserForm.length > 0 && !unitsForUserForm.some((u) => u.id === userForm.unitId)) {
      setUserForm((prev) => ({ ...prev, unitId: unitsForUserForm[0].id }));
    }
  }, [unitsForUserForm, userForm.unitId]);

  const filteredUnits = useMemo(() => {
    if (selectedUniFilter === "all") return units;
    return units.filter((u) => u.universityId === selectedUniFilter);
  }, [units, selectedUniFilter]);

  const filteredUsers = useMemo(() => {
    return users.filter((usr) => {
      if (selectedUniFilter !== "all" && usr.universityId !== selectedUniFilter) return false;
      if (selectedUnitFilter !== "all" && usr.unitId !== selectedUnitFilter) return false;
      return true;
    });
  }, [users, selectedUniFilter, selectedUnitFilter]);

  const handleCreateUniversity = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/universities", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(uniForm),
    });
    const data = await res.json();
    if (!res.ok) {
      void showAlert(data.error || "Failed to add university", "Error");
      return;
    }
    setUniForm({ name: "", shortName: "", slug: "" });
    await loadAll();
  };

  const handleToggleUni = async (uni: UniversityRow) => {
    await fetch("/api/admin/universities", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: uni.id, isActive: !uni.isActive }),
    });
    await loadAll();
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(unitForm),
    });
    const data = await res.json();
    if (!res.ok) {
      void showAlert(data.error || "Failed to add unit", "Error");
      return;
    }
    setUnitForm((prev) => ({ ...prev, name: "", shortName: "" }));
    await loadAll();
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(userForm),
    });
    const data = await res.json();
    if (!res.ok) {
      void showAlert(data.error || "Failed to add member", "Error");
      return;
    }
    setUserForm((prev) => ({
      ...prev,
      name: "",
      username: "",
      phone: "",
      password: "",
      studentId: "",
      department: "",
    }));
    await loadAll();
  };

  const handleToggleUser = async (usr: UserRow) => {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: usr.id, isActive: !usr.isActive }),
    });
    await loadAll();
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-[#EEF2F6] dark:bg-[#020d1a] text-dark dark:text-white">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-dark-3 bg-white dark:bg-dark-2 px-4 sm:px-8 py-3.5 shadow-xs">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="size-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-sm">
              <ShieldCheck className="size-5" />
            </span>
            <div>
              <h1 className="text-sm sm:text-base font-black leading-tight">
                Badhon Super Admin
              </h1>
              <p className="text-[11px] text-dark-5 dark:text-dark-6">
                Universities • Units • Unit Presidents &amp; Members
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stroke dark:border-dark-3 px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition cursor-pointer"
          >
            <LogOut className="size-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 sm:p-8 space-y-6">
        {/* Tabs */}
        <div className="inline-flex p-1 rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 shadow-xs">
          {[
            { id: "universities", label: `Universities (${universities.length})`, icon: GraduationCap },
            { id: "units", label: `Units (${units.length})`, icon: Building2 },
            { id: "users", label: `People & Presidents (${users.length})`, icon: Users },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  activeTab === tab.id
                    ? "bg-rose-600 text-white shadow-sm"
                    : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
                }`}
              >
                <Icon className="size-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* 1. UNIVERSITIES TAB */}
        {activeTab === "universities" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreateUniversity}
              className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-5 shadow-xs space-y-4 h-fit"
            >
              <h2 className="text-sm font-black flex items-center gap-2">
                <Plus className="size-4 text-rose-600" />
                <span>Add University</span>
              </h2>
              <div>
                <label className="block text-[11px] font-bold mb-1">University Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Bangladesh University of Engineering and Technology"
                  value={uniForm.name}
                  onChange={(e) => setUniForm({ ...uniForm, name: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs outline-none focus:border-rose-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1">Short Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BUET"
                    value={uniForm.shortName}
                    onChange={(e) => setUniForm({ ...uniForm, shortName: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs outline-none focus:border-rose-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Subdomain Slug</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. buet"
                    value={uniForm.slug}
                    onChange={(e) =>
                      setUniForm({
                        ...uniForm,
                        slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                      })
                    }
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs font-mono outline-none focus:border-rose-600"
                  />
                </div>
              </div>
              <p className="text-[11px] text-dark-5 dark:text-dark-6">
                Portal URL: <strong className="font-mono">{uniForm.slug || "slug"}.badhon.ml204.online</strong>
              </p>
              <button
                type="submit"
                className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 text-xs font-bold text-white transition cursor-pointer"
              >
                Create University
              </button>
            </form>

            <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 h-fit">
              {universities.map((uni) => (
                <div
                  key={uni.id}
                  className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                        {uni.shortName}
                      </span>
                      <h3 className="font-bold text-sm mt-1">{uni.name}</h3>
                      <p className="text-[11px] text-dark-5 dark:text-dark-6 font-mono flex items-center gap-1 mt-0.5">
                        <Globe className="size-3" />
                        <span>{uni.slug}.badhon.ml204.online</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleUni(uni)}
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full cursor-pointer ${
                        uni.isActive
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-gray-2 text-dark-5"
                      }`}
                    >
                      {uni.isActive ? "Active" : "Disabled"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stroke dark:border-dark-3 text-xs">
                    <span className="text-dark-5 dark:text-dark-6">
                      <strong>{uni._count?.units ?? 0}</strong> units •{" "}
                      <strong>{uni._count?.users ?? 0}</strong> members
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUniFilter(uni.id);
                        setUnitForm((p) => ({ ...p, universityId: uni.id }));
                        setActiveTab("units");
                      }}
                      className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Manage Units →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 2. UNITS TAB */}
        {activeTab === "units" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreateUnit}
              className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-5 shadow-xs space-y-4 h-fit"
            >
              <h2 className="text-sm font-black flex items-center gap-2">
                <Plus className="size-4 text-rose-600" />
                <span>Add Unit</span>
              </h2>
              <div>
                <label className="block text-[11px] font-bold mb-1">University</label>
                <select
                  required
                  value={unitForm.universityId}
                  onChange={(e) => setUnitForm({ ...unitForm, universityId: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs outline-none focus:border-rose-600"
                >
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.shortName})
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
                  value={unitForm.name}
                  onChange={(e) => setUnitForm({ ...unitForm, name: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs outline-none focus:border-rose-600"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Short Name</label>
                <input
                  type="text"
                  placeholder="e.g. Titumir"
                  value={unitForm.shortName}
                  onChange={(e) => setUnitForm({ ...unitForm, shortName: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs outline-none focus:border-rose-600"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 text-xs font-bold text-white transition cursor-pointer"
              >
                Create Unit
              </button>
            </form>

            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center justify-between bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-3.5">
                <span className="text-xs font-bold">Filter by University:</span>
                <select
                  value={selectedUniFilter}
                  onChange={(e) => setSelectedUniFilter(e.target.value)}
                  className="rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-1.5 text-xs"
                >
                  <option value="all">All Universities</option>
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.shortName} — {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 divide-y divide-stroke dark:divide-dark-3 overflow-hidden">
                {filteredUnits.map((unit) => (
                  <div
                    key={unit.id}
                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-dark dark:text-white">
                        {unit.name}{" "}
                        <span className="text-[10px] font-semibold text-dark-5">
                          ({unit.shortName})
                        </span>
                      </p>
                      <p className="text-[11px] text-dark-5 dark:text-dark-6">
                        {unit.university?.shortName} • {unit._count?.users ?? 0} members •{" "}
                        {unit._count?.donors ?? 0} donors
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedUniFilter(unit.universityId);
                        setSelectedUnitFilter(unit.id);
                        setUserForm((p) => ({
                          ...p,
                          universityId: unit.universityId,
                          unitId: unit.id,
                        }));
                        setActiveTab("users");
                      }}
                      className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Members →
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 3. USERS / PRESIDENTS TAB */}
        {activeTab === "users" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreateUser}
              className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-5 shadow-xs space-y-3 h-fit"
            >
              <h2 className="text-sm font-black flex items-center gap-2">
                <Plus className="size-4 text-rose-600" />
                <span>Add Unit President / Member</span>
              </h2>
              <div>
                <label className="block text-[11px] font-bold mb-1">University</label>
                <select
                  required
                  value={userForm.universityId}
                  onChange={(e) => setUserForm({ ...userForm, universityId: e.target.value })}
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
                  value={userForm.unitId}
                  onChange={(e) => setUserForm({ ...userForm, unitId: e.target.value })}
                  className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                >
                  {unitsForUserForm.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={userForm.name}
                    onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Role</label>
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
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
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1">Username</label>
                  <input
                    type="text"
                    required
                    value={userForm.username}
                    onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={userForm.password}
                    onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1">Phone</label>
                  <input
                    type="tel"
                    required
                    placeholder="017XXXXXXXX"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Department</label>
                  <input
                    type="text"
                    value={userForm.department}
                    onChange={(e) => setUserForm({ ...userForm, department: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-rose-600 hover:bg-rose-700 py-2.5 text-xs font-bold text-white transition cursor-pointer"
              >
                Create User
              </button>
            </form>

            <div className="lg:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 p-3.5 text-xs">
                <select
                  value={selectedUniFilter}
                  onChange={(e) => {
                    setSelectedUniFilter(e.target.value);
                    setSelectedUnitFilter("all");
                  }}
                  className="rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-1.5"
                >
                  <option value="all">All Universities</option>
                  {universities.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.shortName}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedUnitFilter}
                  onChange={(e) => setSelectedUnitFilter(e.target.value)}
                  className="rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-1.5"
                >
                  <option value="all">All Units</option>
                  {filteredUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 divide-y divide-stroke dark:divide-dark-3 overflow-hidden">
                {filteredUsers.map((usr) => (
                  <div
                    key={usr.id}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{usr.name}</span>
                        <span className="text-[10px] font-mono text-dark-5">@{usr.username}</span>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                          {usr.role}
                        </span>
                      </div>
                      <p className="text-[11px] text-dark-5 dark:text-dark-6">
                        {usr.university?.shortName || "—"} • {usr.unit?.name || usr.hallUnit} •{" "}
                        <span className="font-mono">{usr.phone}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleUser(usr)}
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full self-start sm:self-auto cursor-pointer ${
                        usr.isActive
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-gray-2 text-dark-5"
                      }`}
                    >
                      <CheckCircle2 className="size-3" />
                      <span>{usr.isActive ? "Active" : "Disabled"}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
