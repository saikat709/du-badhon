"use client";

import { useBadhon } from "@/context/badhon-context";
import { ALL_BLOOD_GROUPS, BloodGroup, getShortHallUnit } from "@/types/badhon";
import { getSafeTelUri } from "@/utils/security";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Droplet,
  Edit3,
  GraduationCap,
  LogOut,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useMemo, useState } from "react";

export default function ProfilePage() {
  const router = useRouter();
  const { currentVolunteer, bloodRequests, donors, refreshState } = useBadhon();

  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<"calls" | "requests">("calls");
  const [editForm, setEditForm] = useState({
    name: currentVolunteer.name,
    phone: currentVolunteer.phone,
    department: currentVolunteer.department || "",
    bloodGroup: (currentVolunteer.bloodGroup || "B+") as BloodGroup,
    bio: "Active voluntary blood transfusion coordinator at Dhaka University.",
    currentPassword: "",
    newPassword: "",
  });
  const [saveLoading, setSaveLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  const openEditModal = () => {
    setEditForm({
      name: currentVolunteer.name,
      phone: currentVolunteer.phone,
      department: currentVolunteer.department || "",
      bloodGroup: (currentVolunteer.bloodGroup || "B+") as BloodGroup,
      bio: "Active voluntary blood transfusion coordinator at Dhaka University.",
      currentPassword: "",
      newPassword: "",
    });
    setFeedback(null);
    setIsEditing(true);
  };

  const coordinatedRequests = useMemo(() => {
    return bloodRequests.filter(
      (r) =>
        r.createdByVolunteerName === currentVolunteer.name ||
        r.managedByVolunteerId === currentVolunteer.id,
    );
  }, [bloodRequests, currentVolunteer]);

  const myCallLogs = useMemo(() => {
    const logs: Array<{
      id: string;
      donorName: string;
      donorPhone: string;
      bloodGroup: string;
      outcome: string;
      comment: string;
      timestamp: string;
    }> = [];

    donors.forEach((donor) => {
      donor.callHistory.forEach((c) => {
        if (c.volunteerId === currentVolunteer.id) {
          logs.push({
            id: c.id,
            donorName: donor.name,
            donorPhone: donor.phone,
            bloodGroup: donor.bloodGroup,
            outcome: c.outcome,
            comment: c.comment,
            timestamp: c.timestamp,
          });
        }
      });
    });

    return logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [donors, currentVolunteer]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/auth/sign-in");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", msg: data.error || "Failed to update profile." });
        setSaveLoading(false);
        return;
      }

      setFeedback({ type: "success", msg: "Profile successfully updated!" });
      await refreshState();
      setTimeout(() => {
        setIsEditing(false);
        setFeedback(null);
        setSaveLoading(false);
      }, 800);
    } catch {
      setFeedback({ type: "error", msg: "Network error saving profile." });
      setSaveLoading(false);
    }
  };

  const initials = currentVolunteer.name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("");

  return (
    <div className="space-y-5 max-w-5xl mx-auto">
      {/* Compact Identity & Stats Header */}
      <div className="rounded-3xl bg-gradient-to-r from-rose-900 via-rose-800 to-slate-900 p-5 sm:p-6 text-white shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div
              className="size-16 sm:size-18 rounded-2xl text-white font-black text-xl flex items-center justify-center shrink-0 shadow-lg ring-2 ring-white/25"
              style={{ backgroundColor: currentVolunteer.avatarBg }}
            >
              {initials}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight truncate">
                  {currentVolunteer.name}
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20">
                  <ShieldCheck className="size-3" />
                  <span>{currentVolunteer.role}</span>
                </span>
                {currentVolunteer.bloodGroup && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white">
                    <Droplet className="size-2.5 fill-white" />
                    <span>{currentVolunteer.bloodGroup}</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-rose-100">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="size-3.5 text-rose-300" />
                  <span>{currentVolunteer.hallUnit}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="size-3.5 text-rose-300" />
                  <span>{currentVolunteer.department || "University of Dhaka"}</span>
                </span>
                <a
                  href={getSafeTelUri(currentVolunteer.phone)}
                  className="inline-flex items-center gap-1.5 hover:text-white underline-offset-2 hover:underline"
                >
                  <Phone className="size-3.5 text-rose-300" />
                  <span className="font-mono">{currentVolunteer.phone}</span>
                </a>
              </div>

              <p className="text-[11px] text-rose-200/90">
                Student ID: <strong className="font-mono text-white">{currentVolunteer.studentId}</strong>
                {currentVolunteer.session ? ` • Session: ${currentVolunteer.session}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openEditModal}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-rose-900 hover:bg-rose-50 text-xs font-black shadow-sm transition cursor-pointer"
              >
                <Edit3 className="size-3.5" />
                <span>Edit Profile</span>
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition cursor-pointer"
              >
                <LogOut className="size-3.5" />
                <span>Sign Out</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 w-full sm:w-auto">
              <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-center">
                <span className="text-[10px] text-rose-200 block">Calls</span>
                <span className="text-sm font-black text-white">{myCallLogs.length}</span>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-center">
                <span className="text-[10px] text-rose-200 block">Managed</span>
                <span className="text-sm font-black text-emerald-300">{coordinatedRequests.length}</span>
              </div>
              <div className="rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-center">
                <span className="text-[10px] text-rose-200 block">Unit</span>
                <span className="text-xs font-black text-white truncate block max-w-[80px]">
                  {getShortHallUnit(currentVolunteer.hallUnit)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Activity Tabs */}
      <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 shadow-xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-stroke dark:border-dark-3">
          <div className="inline-flex p-1 rounded-xl bg-gray-1 dark:bg-dark-3 border border-stroke dark:border-dark-4">
            <button
              type="button"
              onClick={() => setActiveTab("calls")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === "calls"
                  ? "bg-white dark:bg-dark-2 text-rose-600 shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              Recent Calls ({myCallLogs.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("requests")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                activeTab === "requests"
                  ? "bg-white dark:bg-dark-2 text-rose-600 shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              Coordinated Requests ({coordinatedRequests.length})
            </button>
          </div>

          <Link
            href={activeTab === "calls" ? "/search-blood" : "/blood-requests"}
            className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
          >
            {activeTab === "calls" ? "Call More Donors →" : "View All Requests →"}
          </Link>
        </div>

        <div className="p-5">
          {activeTab === "calls" ? (
            myCallLogs.length === 0 ? (
              <p className="text-xs text-dark-5 dark:text-dark-6 py-10 text-center">
                You have not logged any donor calls yet. Go to{" "}
                <Link href="/search-blood" className="text-rose-600 font-bold hover:underline">
                  Search Donors
                </Link>{" "}
                to start coordinating.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                {myCallLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl bg-gray-1/60 dark:bg-dark-3/60 border border-stroke dark:border-dark-4 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-dark dark:text-white truncate">{log.donorName}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 shrink-0">
                          {log.bloodGroup}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          log.outcome === "agreed"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : log.outcome === "refused"
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                              : "bg-gray-2 text-dark-5 dark:bg-dark-4 dark:text-dark-6"
                        }`}
                      >
                        {log.outcome}
                      </span>
                    </div>
                    <p className="text-dark-5 dark:text-dark-6 text-[11px]">{log.comment}</p>
                    <p className="text-[10px] text-gray-5">
                      {new Date(log.timestamp).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )
          ) : coordinatedRequests.length === 0 ? (
            <p className="text-xs text-dark-5 dark:text-dark-6 py-10 text-center">
              No requisitions coordinated yet. When you create or manage requests, they will appear here.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {coordinatedRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-3.5 rounded-xl bg-gray-1/60 dark:bg-dark-3/60 border border-stroke dark:border-dark-4 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-600 text-white shrink-0">
                        {req.bloodGroup}
                      </span>
                      <span className="font-bold text-dark dark:text-white truncate">
                        {req.patientName}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 shrink-0">
                      {req.status}
                    </span>
                  </div>
                  <p className="text-dark-5 dark:text-dark-6 text-[11px] truncate">
                    {req.hospital} • {req.managedBags}/{req.totalBags} bags managed
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Profile Modal */}
      {isEditing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsEditing(false)}
        >
          <div
            className="w-full max-w-lg bg-white dark:bg-dark-2 rounded-2xl shadow-2xl border border-stroke dark:border-dark-3 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-stroke dark:border-dark-3 flex items-center justify-between">
              <h2 className="font-black text-sm text-dark dark:text-white flex items-center gap-2">
                <Edit3 className="size-4 text-rose-600" />
                <span>Edit Profile & Security</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="p-1 rounded-lg hover:bg-gray-1 dark:hover:bg-dark-3 text-dark-5"
              >
                <X className="size-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="p-5 space-y-4 text-xs">
              {feedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                    feedback.type === "success"
                      ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                      : "bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400"
                  }`}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle2 className="size-4" />
                  ) : (
                    <AlertCircle className="size-4" />
                  )}
                  <span>{feedback.msg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-dark dark:text-white block mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-dark dark:text-white outline-none focus:border-rose-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-dark dark:text-white block mb-1">
                    Blood Group
                  </label>
                  <select
                    value={editForm.bloodGroup}
                    onChange={(e) =>
                      setEditForm({ ...editForm, bloodGroup: e.target.value as BloodGroup })
                    }
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-dark dark:text-white outline-none focus:border-rose-600"
                  >
                    {ALL_BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-dark dark:text-white block mb-1">
                    Phone Contact
                  </label>
                  <input
                    type="tel"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-dark dark:text-white outline-none focus:border-rose-600"
                  />
                </div>
                <div>
                  <label className="font-bold text-dark dark:text-white block mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.department}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                    className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-dark dark:text-white outline-none focus:border-rose-600"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-stroke dark:border-dark-3 space-y-3">
                <span className="font-bold text-dark dark:text-white block">
                  Change Password (Optional)
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] text-dark-5 dark:text-dark-6 block mb-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      placeholder="Enter current"
                      value={editForm.currentPassword}
                      onChange={(e) =>
                        setEditForm({ ...editForm, currentPassword: e.target.value })
                      }
                      className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-dark dark:text-white outline-none focus:border-rose-600"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-dark-5 dark:text-dark-6 block mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      placeholder="At least 4 chars"
                      value={editForm.newPassword}
                      onChange={(e) =>
                        setEditForm({ ...editForm, newPassword: e.target.value })
                      }
                      className="w-full rounded-xl border border-stroke dark:border-dark-3 bg-gray-1 dark:bg-dark-3 px-3 py-2 text-dark dark:text-white outline-none focus:border-rose-600"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 flex items-center justify-end gap-2 border-t border-stroke dark:border-dark-3">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-xl border border-stroke text-dark-5 hover:text-dark text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saveLoading}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition disabled:opacity-60"
                >
                  {saveLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
