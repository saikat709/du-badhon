"use client";

import { useBadhon } from "@/context/badhon-context";
import { useDialog } from "@/components/ui/dialog-provider";
import { ALL_HALL_UNITS, VolunteerMember } from "@/types/badhon";
import { getSafeTelUri } from "@/utils/security";
import {
  Award,
  Building2,
  Check,
  CheckCircle2,
  Edit2,
  GraduationCap,
  HeartHandshake,
  LayoutGrid,
  List,
  Mail,
  Phone,
  PhoneCall,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import React, { useMemo, useState } from "react";

const AVAILABLE_ROLES = [
  "President",
  "Vice President",
  "General Secretary",
  "Joint General Secretary",
  "Organizing Secretary",
  "Assistant Organizing Secretary",
  "Public Relations Secretary",
  "Executive Member",
  "Active Volunteer",
  "Member",
];

export default function MyClubPage() {
  const { currentVolunteer, volunteers, updateVolunteerRole, addVolunteerMember, donors } =
    useBadhon();
  const { showAlert } = useDialog();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRoleFilter, setSelectedRoleFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [editingVolunteerId, setEditingVolunteerId] = useState<string | null>(null);
  const [newRoleValue, setNewRoleValue] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Form state for adding new member
  const [newMemberData, setNewMemberData] = useState({
    name: "",
    phone: "",
    studentId: "",
    department: "",
    session: "2021-2022",
    role: "Member",
  });

  const userRole = (currentVolunteer.role || "").toUpperCase();
  const isExecutiveOrAdmin =
    userRole.includes("ADMIN") ||
    userRole.includes("PRESIDENT") ||
    userRole.includes("SECRETARY") ||
    userRole.includes("EXECUTIVE");

  // Filter volunteers strictly from the current volunteer's hall unit
  const unitVolunteers = useMemo(() => {
    return volunteers.filter((v) => v.hallUnit === currentVolunteer.hallUnit);
  }, [volunteers, currentVolunteer.hallUnit]);

  // Donors from this hall unit
  const unitDonors = useMemo(() => {
    return donors.filter((d) => d.hallUnit === currentVolunteer.hallUnit);
  }, [donors, currentVolunteer.hallUnit]);

  const totalDonationsCoordinated = unitDonors.reduce(
    (acc, d) => acc + (d.totalDonations || 0),
    0,
  );

  // Apply search and role filters
  const filteredVolunteers = useMemo(() => {
    return unitVolunteers.filter((v) => {
      if (selectedRoleFilter !== "all" && v.role !== selectedRoleFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = v.name.toLowerCase().includes(q);
        const matchesPhone = v.phone.includes(q);
        const matchesDept = (v.department || "").toLowerCase().includes(q);
        const matchesId = (v.studentId || "").includes(q);
        return matchesName || matchesPhone || matchesDept || matchesId;
      }
      return true;
    });
  }, [unitVolunteers, selectedRoleFilter, searchQuery]);

  const handleStartEditRole = (volunteer: VolunteerMember) => {
    setEditingVolunteerId(volunteer.id);
    setNewRoleValue(volunteer.role);
  };

  const handleSaveRole = (volunteerId: string) => {
    if (newRoleValue) {
      updateVolunteerRole(volunteerId, newRoleValue);
      setEditingVolunteerId(null);
      setSuccessNotice("Member role successfully updated!");
      setTimeout(() => setSuccessNotice(null), 3000);
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberData.name || !newMemberData.phone) {
      void showAlert("Please enter at least member name and phone number.", "Missing Fields");
      return;
    }

    addVolunteerMember({
      name: newMemberData.name,
      phone: newMemberData.phone,
      studentId: newMemberData.studentId || "DU-" + Math.floor(100000 + Math.random() * 900000),
      department: newMemberData.department || "Faculty of Science",
      hallUnit: currentVolunteer.hallUnit,
      role: newMemberData.role,
      avatarBg: "bg-rose-600",
    });

    setShowAddModal(false);
    setNewMemberData({
      name: "",
      phone: "",
      studentId: "",
      department: "",
      session: "2021-2022",
      role: "Member",
    });
    setSuccessNotice("New volunteer member added to your unit!");
    setTimeout(() => setSuccessNotice(null), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner with Compact Right-Side Stats */}
      <div className="rounded-3xl bg-gradient-to-r from-rose-900 via-rose-800 to-slate-900 p-5 md:p-6 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-white/20 backdrop-blur-xs flex items-center gap-1.5">
                <ShieldCheck className="size-3.5" />
                <span>Unit Administration</span>
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-rose-500/40 border border-rose-400/30">
                Your Role: {currentVolunteer.role}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              {currentVolunteer.hallUnit}
            </h1>
            <p className="text-xs sm:text-sm text-rose-100 max-w-xl">
              Official unit management console for DU Badhon. Coordinate volunteers, update leadership designations, and monitor unit blood drives.
            </p>

            {isExecutiveOrAdmin && (
              <div className="pt-1">
                <button
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-rose-900 hover:bg-rose-50 font-black text-xs shadow-lg transition active:scale-95 cursor-pointer"
                >
                  <Plus className="size-4" />
                  <span>Register Unit Member</span>
                </button>
              </div>
            )}
          </div>

          {/* Compact 2x2 Stats Grid on Right */}
          <div className="grid grid-cols-2 gap-2.5 shrink-0 lg:w-[340px]">
            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  Unit Volunteers
                </span>
                <Users className="size-3.5 text-rose-200 shrink-0" />
              </div>
              <p className="text-xl font-black text-white mt-0.5">{unitVolunteers.length}</p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  Executive
                </span>
                <Award className="size-3.5 text-amber-300 shrink-0" />
              </div>
              <p className="text-xl font-black text-amber-300 mt-0.5">
                {unitVolunteers.filter((v) => !v.role.toLowerCase().includes("member") || v.role.toLowerCase().includes("executive")).length}
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  Unit Donors
                </span>
                <HeartHandshake className="size-3.5 text-sky-300 shrink-0" />
              </div>
              <p className="text-xl font-black text-sky-300 mt-0.5">{unitDonors.length}</p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-xs px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-200">
                  Donations
                </span>
                <CheckCircle2 className="size-3.5 text-emerald-300 shrink-0" />
              </div>
              <p className="text-xl font-black text-emerald-300 mt-0.5">
                {totalDonationsCoordinated}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Success Notification */}
      {successNotice && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4.5 text-emerald-600 shrink-0" />
            <span>{successNotice}</span>
          </div>
          <button
            onClick={() => setSuccessNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 dark:text-emerald-400 font-black"
          >
            ✕
          </button>
        </div>
      )}

      {/* Roster Controls & Filters */}
      <div className="p-3.5 rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-dark-5 dark:text-dark-6" />
          <input
            type="text"
            placeholder="Search member by name, phone, or dept..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-stroke dark:border-dark-4 bg-gray-1 dark:bg-dark-3 text-dark dark:text-white text-xs font-medium focus:outline-hidden focus:border-primary transition"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <select
            value={selectedRoleFilter}
            onChange={(e) => setSelectedRoleFilter(e.target.value)}
            className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-stroke dark:border-dark-4 bg-gray-1 dark:bg-dark-3 text-dark dark:text-white text-xs font-medium focus:outline-hidden focus:border-primary transition"
          >
            <option value="all">All Member Roles</option>
            {AVAILABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center rounded-xl border border-stroke dark:border-dark-4 bg-gray-1 dark:bg-dark-3 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              title="Grid view"
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === "grid"
                  ? "bg-white dark:bg-dark-2 text-rose-600 shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              title="List view"
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === "list"
                  ? "bg-white dark:bg-dark-2 text-rose-600 shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              <List className="size-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Volunteer Members Roster (Grid or List) */}
      {viewMode === "grid" ? (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredVolunteers.map((vol) => {
          const isCurrentUser = vol.id === currentVolunteer.id;
          const isEditing = editingVolunteerId === vol.id;

          return (
            <div
              key={vol.id}
              className={`rounded-3xl p-5 border transition shadow-xs flex flex-col justify-between space-y-4 ${
                isCurrentUser
                  ? "bg-rose-50/50 dark:bg-rose-950/20 border-rose-300 dark:border-rose-900/60"
                  : "bg-white dark:bg-dark-2 border-stroke dark:border-dark-3"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`size-11 rounded-2xl flex items-center justify-center font-black text-white text-base shadow-sm ${
                        vol.avatarBg || "bg-rose-600"
                      }`}
                    >
                      {vol.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-bold text-dark dark:text-white text-sm flex items-center gap-1.5">
                        <span>{vol.name}</span>
                        {isCurrentUser && (
                          <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-rose-600 text-white">
                            You
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-dark-5 dark:text-dark-6">
                        {vol.department || "University of Dhaka"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-gray-1 dark:bg-dark-3 text-xs space-y-1.5">
                  <div className="flex justify-between items-center">
                    <span className="text-dark-5 dark:text-dark-6">Phone:</span>
                    <strong className="font-mono text-dark dark:text-white">{vol.phone}</strong>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-dark-5 dark:text-dark-6">Student ID:</span>
                    <strong className="font-mono text-dark dark:text-white">
                      {vol.studentId || "N/A"}
                    </strong>
                  </div>
                </div>

                {/* Role Designation Box */}
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-dark-5 dark:text-dark-6 block mb-1">
                    Designation:
                  </span>
                  {isEditing ? (
                    <div className="flex items-center gap-2">
                      <select
                        value={newRoleValue}
                        onChange={(e) => setNewRoleValue(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded-xl border border-primary bg-white dark:bg-dark-2 text-dark dark:text-white text-xs font-bold focus:outline-hidden"
                      >
                        {AVAILABLE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleSaveRole(vol.id)}
                        className="p-1.5 rounded-xl bg-emerald-600 text-white shadow-xs hover:bg-emerald-700"
                        title="Save Role"
                      >
                        <Check className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                        <Award className="size-3.5" />
                        <span>{vol.role}</span>
                      </span>

                      {isExecutiveOrAdmin && (
                        <button
                          onClick={() => handleStartEditRole(vol)}
                          className="text-[11px] font-bold text-dark-5 hover:text-primary transition flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="size-3" />
                          <span>Change Role</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Contact Footer */}
              <div className="pt-2 border-t border-stroke/60 dark:border-dark-4 flex items-center justify-between">
                <a
                  href={getSafeTelUri(vol.phone)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 hover:text-emerald-700 transition"
                >
                  <PhoneCall className="size-3.5" />
                  <span>Call Member</span>
                </a>

                <span className="text-[11px] text-dark-5 dark:text-dark-6">
                  {currentVolunteer.hallUnit.split(" ")[0]}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 shadow-xs divide-y divide-stroke dark:divide-dark-3 overflow-hidden">
          {filteredVolunteers.map((vol) => {
            const isCurrentUser = vol.id === currentVolunteer.id;
            const isEditing = editingVolunteerId === vol.id;

            return (
              <div
                key={vol.id}
                className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                  isCurrentUser ? "bg-rose-50/50 dark:bg-rose-950/20" : "hover:bg-gray-1/60 dark:hover:bg-dark-3/40"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`size-9 rounded-xl flex items-center justify-center font-black text-white text-sm shrink-0 ${
                      vol.avatarBg || "bg-rose-600"
                    }`}
                  >
                    {vol.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-dark dark:text-white truncate">
                        {vol.name}
                      </span>
                      {isCurrentUser && (
                        <span className="text-[10px] font-black px-1.5 py-0.2 rounded bg-rose-600 text-white shrink-0">
                          You
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-dark-5 dark:text-dark-6 truncate">
                      {vol.department || "University of Dhaka"} • ID: {vol.studentId || "N/A"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={newRoleValue}
                        onChange={(e) => setNewRoleValue(e.target.value)}
                        className="px-2 py-1 rounded-lg border border-primary bg-white dark:bg-dark-2 text-dark dark:text-white text-xs font-bold"
                      >
                        {AVAILABLE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => handleSaveRole(vol.id)}
                        className="p-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                        title="Save Role"
                      >
                        <Check className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                        <Award className="size-3" />
                        <span>{vol.role}</span>
                      </span>
                      {isExecutiveOrAdmin && (
                        <button
                          onClick={() => handleStartEditRole(vol)}
                          className="text-[11px] font-bold text-dark-5 hover:text-primary transition cursor-pointer"
                          title="Change Role"
                        >
                          <Edit2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  )}

                  <span className="font-mono text-xs text-dark dark:text-white">
                    {vol.phone}
                  </span>

                  <a
                    href={getSafeTelUri(vol.phone)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 text-xs font-bold transition shrink-0"
                  >
                    <PhoneCall className="size-3" />
                    <span>Call</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Member Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-dark-2 rounded-3xl p-6 shadow-2xl border border-stroke dark:border-dark-3 space-y-5 animate-in fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-rose-500/10 text-rose-600">
                <Users className="size-6" />
              </span>
              <div>
                <h3 className="text-lg font-black text-dark dark:text-white">
                  Register Volunteer Member
                </h3>
                <p className="text-xs text-dark-5 dark:text-dark-6">
                  Add an active Badhon member to {currentVolunteer.hallUnit}
                </p>
              </div>
            </div>

            <form onSubmit={handleAddMember} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-dark dark:text-white mb-1.5">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tanvir Hasan"
                  value={newMemberData.name}
                  onChange={(e) =>
                    setNewMemberData({ ...newMemberData, name: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stroke dark:border-dark-4 bg-gray-1 dark:bg-dark-3 text-dark dark:text-white text-xs font-medium focus:outline-hidden focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-dark dark:text-white mb-1.5">
                    Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="01XXXXXXXXX"
                    value={newMemberData.phone}
                    onChange={(e) =>
                      setNewMemberData({ ...newMemberData, phone: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stroke dark:border-dark-4 bg-gray-1 dark:bg-dark-3 text-dark dark:text-white text-xs font-medium focus:outline-hidden focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-dark dark:text-white mb-1.5">
                    Student ID
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2021-123-456"
                    value={newMemberData.studentId}
                    onChange={(e) =>
                      setNewMemberData({ ...newMemberData, studentId: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stroke dark:border-dark-4 bg-gray-1 dark:bg-dark-3 text-dark dark:text-white text-xs font-medium focus:outline-hidden focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-dark dark:text-white mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Physics"
                    value={newMemberData.department}
                    onChange={(e) =>
                      setNewMemberData({ ...newMemberData, department: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stroke dark:border-dark-4 bg-gray-1 dark:bg-dark-3 text-dark dark:text-white text-xs font-medium focus:outline-hidden focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-dark dark:text-white mb-1.5">
                    Designation Role
                  </label>
                  <select
                    value={newMemberData.role}
                    onChange={(e) =>
                      setNewMemberData({ ...newMemberData, role: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stroke dark:border-dark-4 bg-gray-1 dark:bg-dark-3 text-dark dark:text-white text-xs font-medium focus:outline-hidden focus:border-primary"
                  >
                    {AVAILABLE_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-stroke dark:border-dark-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-dark-5 hover:bg-gray-1 dark:hover:bg-dark-3 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-primary text-white text-xs font-bold shadow-md hover:bg-primary/90 transition"
                >
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
