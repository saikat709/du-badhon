"use client";

import { CallDonorModal } from "@/components/Donors/CallDonorModal";
import { DonorCard } from "@/components/Donors/DonorCard";
import { NewDonorModal } from "@/components/Donors/NewDonorModal";
import { useBadhon, isDonorEligible, isLockActive } from "@/context/badhon-context";
import { useDialog } from "@/components/ui/dialog-provider";
import { ALL_BLOOD_GROUPS, Donor, getShortHallUnit } from "@/types/badhon";
import {
  ChevronDown,
  Droplet,
  LayoutGrid,
  List,
  Lock,
  PhoneCall,
  Plus,
  Search,
  Users,
} from "lucide-react";
import React, { Suspense, useMemo, useState } from "react";

const BLOOD_GROUPS = ALL_BLOOD_GROUPS;

function DonorsContent() {
  const { donors, currentVolunteer, addDonor, startCallingDonor } = useBadhon();
  const { showAlert } = useDialog();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<string>("all");
  const [eligibilityFilter, setEligibilityFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCallDonor, setActiveCallDonor] = useState<Donor | null>(null);

  const stats = useMemo(() => {
    const total = donors.length;
    const totalDonations = donors.reduce((sum, d) => sum + d.totalDonations, 0);
    const readyCount = donors.filter((d) => isDonorEligible(d.lastDonationDate)).length;
    const currentlyCalling = donors.filter((d) => isLockActive(d.currentLock)).length;

    return { total, totalDonations, readyCount, currentlyCalling };
  }, [donors]);

  const filteredDonors = useMemo(() => {
    return donors.filter((d) => {
      if (selectedGroup !== "all" && d.bloodGroup !== selectedGroup) return false;
      if (eligibilityFilter === "ready" && !isDonorEligible(d.lastDonationDate)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const mName = d.name.toLowerCase().includes(q);
        const mDept = d.department.toLowerCase().includes(q);
        const mSession = d.session.toLowerCase().includes(q);
        const mPhone = d.phone.includes(q);
        if (!mName && !mDept && !mSession && !mPhone) return false;
      }
      return true;
    });
  }, [donors, selectedGroup, eligibilityFilter, searchQuery]);

  const handleStartCall = (donor: Donor) => {
    const res = startCallingDonor(donor.id);
    if (!res.success) {
      void showAlert(res.message || "Unable to start call.", "Donor Locked");
      return;
    }
    setActiveCallDonor(donor);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-dark dark:text-white flex items-center gap-2">
            <Users className="size-7 text-rose-600" />
            <span>DU Badhon Donors Registry</span>
          </h1>
          <p className="text-xs text-dark-5 dark:text-dark-6 mt-1">
            Student blood donor directory for {currentVolunteer.hallUnit}.
          </p>
        </div>

        <button
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition active:scale-95"
        >
          <Plus className="size-4" />
          <span>Register New Donor</span>
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-dark-2 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-xs">
          <p className="text-xs text-dark-5 dark:text-dark-6 font-medium">Registered Donors</p>
          <p className="text-2xl font-black text-dark dark:text-white mt-1">{stats.total}</p>
          <p className="text-[11px] text-dark-5 dark:text-dark-6 mt-0.5">Registered in your unit</p>
        </div>

        <div className="bg-white dark:bg-dark-2 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-xs">
          <p className="text-xs text-dark-5 dark:text-dark-6 font-medium">Ready to Donate</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.readyCount}
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
            Cooldown cleared (90d+)
          </p>
        </div>

        <div className="bg-white dark:bg-dark-2 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-xs">
          <p className="text-xs text-dark-5 dark:text-dark-6 font-medium">Currently In-Call</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">
            {stats.currentlyCalling}
          </p>
          <p className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold mt-0.5">
            Locked by volunteers
          </p>
        </div>

        <div className="bg-white dark:bg-dark-2 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-xs">
          <p className="text-xs text-dark-5 dark:text-dark-6 font-medium">Total Blood Units Donated</p>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {stats.totalDonations} bags
          </p>
          <p className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold mt-0.5">
            Cumulative life-saving donations
          </p>
        </div>
      </div>

      {/* Filter and Search Box */}
      <div className="bg-white dark:bg-dark-2 p-4 rounded-2xl border border-stroke dark:border-dark-3 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 justify-between items-center">
          <div className="w-full sm:w-72 relative">
            <input
              type="text"
              placeholder="Search by name, department, session, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-stroke bg-gray-1 dark:bg-dark-3 pl-8 pr-3.5 py-2 text-xs text-dark dark:text-white outline-none focus:border-rose-600"
            />
            <Search className="size-3.5 text-gray-4 absolute left-2.5 top-2.5" />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex-1 sm:w-64 relative">
              <select
                value={eligibilityFilter}
                onChange={(e) => setEligibilityFilter(e.target.value)}
                className="w-full appearance-none rounded-xl border border-stroke dark:border-dark-4 bg-gray-1/70 dark:bg-dark-3 pl-3.5 pr-9 py-2.5 text-xs font-semibold text-dark dark:text-white outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-500/15 transition cursor-pointer"
              >
                <option value="all">All Unit Donors</option>
                <option value="ready">Ready to Donate (90d+)</option>
              </select>
              <ChevronDown className="size-3.5 text-dark-5 dark:text-dark-6 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>

            <div className="inline-flex items-center rounded-xl border border-stroke dark:border-dark-4 bg-gray-1/70 dark:bg-dark-3 p-1 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-white dark:bg-dark-2 text-rose-600 shadow-xs"
                    : "text-dark-5 dark:text-dark-6"
                }`}
              >
                <LayoutGrid className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === "list"
                    ? "bg-white dark:bg-dark-2 text-rose-600 shadow-xs"
                    : "text-dark-5 dark:text-dark-6"
                }`}
              >
                <List className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Blood Groups: Wrapped responsive pills, no ugly horizontal scrollbar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stroke dark:border-dark-3">
          <span className="text-[11px] font-bold text-dark-5 dark:text-dark-6 mr-1 inline-flex items-center gap-1">
            <Droplet className="size-3 text-rose-500" />
            <span>Group:</span>
          </span>
          <button
            onClick={() => setSelectedGroup("all")}
            className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
              selectedGroup === "all"
                ? "bg-dark text-white dark:bg-white dark:text-dark shadow-2xs"
                : "bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6 hover:bg-gray-3 hover:text-dark dark:hover:text-white"
            }`}
          >
            All
          </button>
          {BLOOD_GROUPS.map((bg) => (
            <button
              key={bg}
              onClick={() => setSelectedGroup(bg)}
              className={`px-2.5 py-1 rounded-lg text-xs font-black transition ${
                selectedGroup === bg
                  ? "bg-rose-600 text-white shadow-xs"
                  : "bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
              }`}
            >
              {bg}
            </button>
          ))}
        </div>
      </div>

      {/* Grid or List */}
      {viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDonors.map((donor) => (
            <DonorCard key={donor.id} donor={donor} onCall={handleStartCall} />
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-dark-2 rounded-2xl border border-stroke dark:border-dark-3 shadow-xs divide-y divide-stroke dark:divide-dark-3 overflow-hidden">
          {filteredDonors.map((donor) => {
            const locked = isLockActive(donor.currentLock);
            const eligible = isDonorEligible(donor.lastDonationDate);
            return (
              <div
                key={donor.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-1/60 dark:hover:bg-dark-3/40 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="min-w-[44px] text-center py-1 rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 font-black text-xs shrink-0">
                    {donor.bloodGroup}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-dark dark:text-white truncate">
                        {donor.name}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          eligible
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {eligible ? "Ready" : "Cooldown"}
                      </span>
                      {locked && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 shrink-0">
                          <Lock className="size-2.5" />
                          <span>{donor.currentLock?.lockedByVolunteerName}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-dark-5 dark:text-dark-6 truncate">
                      {getShortHallUnit(donor.hallUnit)} • {donor.department} ({donor.session}) • {donor.totalDonations} donations
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-xs text-dark dark:text-white">{donor.phone}</span>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => handleStartCall(donor)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <PhoneCall className="size-3.5" />
                    <span>{locked ? "Locked" : "Call"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <NewDonorModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={(data) => {
          addDonor(data);
        }}
      />

      <CallDonorModal
        donor={activeCallDonor}
        onClose={() => setActiveCallDonor(null)}
      />
    </div>
  );
}

export default function DonorsPage() {
  return (
    <Suspense>
      <DonorsContent />
    </Suspense>
  );
}
