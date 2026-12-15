"use client";

import { CallDonorModal } from "@/components/Donors/CallDonorModal";
import { DonorCard } from "@/components/Donors/DonorCard";
import { useBadhon, isDonorEligible, isLockActive, getDaysSinceDonation } from "@/context/badhon-context";
import { useDialog } from "@/components/ui/dialog-provider";
import { ALL_BLOOD_GROUPS, ALL_HALL_UNITS, BloodGroup, Donor, getShortHallUnit } from "@/types/badhon";
import {
  ArrowLeft,
  Building2,
  ChevronDown,
  Droplet,
  Eye,
  LayoutGrid,
  List,
  Lock,
  PhoneCall,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useMemo, useState } from "react";

const BLOOD_GROUPS = ALL_BLOOD_GROUPS;
const HALL_UNITS = ALL_HALL_UNITS;

const COMPATIBLE_DONOR_GROUPS: Record<BloodGroup, BloodGroup[]> = {
  "O-": ["O-"],
  "O+": ["O+", "O-"],
  "A-": ["A-", "O-"],
  "A+": ["A+", "A-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "AB+": ["AB+", "AB-", "A+", "A-", "B+", "B-", "O+", "O-"],
};

function SearchBloodContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showAlert } = useDialog();
  const {
    donors,
    bloodRequests,
    currentVolunteer,
    requestViewers,
    startCallingDonor,
    assignDonorToBag,
    pulseViewer,
  } = useBadhon();

  const requestIdParam = searchParams.get("requestId");
  const groupParam = searchParams.get("group");
  const bagNumberParam = searchParams.get("bagNumber");

  const [selectedGroup, setSelectedGroup] = useState<string>(groupParam || "all");
  const [selectedUnit, setSelectedUnit] = useState<string>(currentVolunteer.hallUnit || "all");
  const [eligibilityFilter, setEligibilityFilter] = useState<string>("ready");
  const [includeCompatible, setIncludeCompatible] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCallDonor, setActiveCallDonor] = useState<Donor | null>(null);

  const targetRequest = useMemo(() => {
    if (!requestIdParam) return null;
    return bloodRequests.find((r) => r.id === requestIdParam) || null;
  }, [requestIdParam, bloodRequests]);

  // Multi-volunteer search pulse heartbeat
  React.useEffect(() => {
    if (!targetRequest) return;
    pulseViewer(targetRequest.id);
    const interval = setInterval(() => {
      pulseViewer(targetRequest.id);
    }, 10000);
    return () => clearInterval(interval);
  }, [targetRequest, pulseViewer]);

  const targetBagNumber = bagNumberParam ? parseInt(bagNumberParam) : 1;

  const otherSearchers = useMemo(() => {
    if (!targetRequest) return [];
    const list = requestViewers[targetRequest.id] || [];
    return list.filter((v) => v.userId !== currentVolunteer.id);
  }, [targetRequest, requestViewers, currentVolunteer.id]);

  // Filtered + smart-sorted donors
  const filteredDonors = useMemo(() => {
    const allowedGroups =
      selectedGroup === "all"
        ? null
        : includeCompatible && COMPATIBLE_DONOR_GROUPS[selectedGroup as BloodGroup]
          ? COMPATIBLE_DONOR_GROUPS[selectedGroup as BloodGroup]
          : [selectedGroup];

    const filtered = donors.filter((donor) => {
      if (allowedGroups && !allowedGroups.includes(donor.bloodGroup)) {
        return false;
      }

      if (selectedUnit === "other") {
        if (donor.hallUnit === currentVolunteer.hallUnit) return false;
      } else if (selectedUnit !== "all" && donor.hallUnit !== selectedUnit) {
        return false;
      }

      if (eligibilityFilter === "ready" && !isDonorEligible(donor.lastDonationDate)) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = donor.name.toLowerCase().includes(q);
        const matchesDept = donor.department.toLowerCase().includes(q);
        const matchesSession = donor.session.toLowerCase().includes(q);
        const matchesPhone = donor.phone.includes(q);
        if (!matchesName && !matchesDept && !matchesSession && !matchesPhone) {
          return false;
        }
      }

      return true;
    });

    // Smart sort: exact blood group -> unlocked & available -> not recently refused/unreachable -> longest rest
    return [...filtered].sort((a, b) => {
      if (selectedGroup !== "all") {
        const aExact = a.bloodGroup === selectedGroup ? 0 : 1;
        const bExact = b.bloodGroup === selectedGroup ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;
      }

      const aBlocked = !a.isAvailable || isLockActive(a.currentLock) ? 1 : 0;
      const bBlocked = !b.isAvailable || isLockActive(b.currentLock) ? 1 : 0;
      if (aBlocked !== bBlocked) return aBlocked - bBlocked;

      const badOutcomes = new Set(["refused", "unreachable", "ineligible"]);
      const aBad = a.callHistory[0] && badOutcomes.has(a.callHistory[0].outcome) ? 1 : 0;
      const bBad = b.callHistory[0] && badOutcomes.has(b.callHistory[0].outcome) ? 1 : 0;
      if (aBad !== bBad) return aBad - bBad;

      const aDays = getDaysSinceDonation(a.lastDonationDate) ?? 9999;
      const bDays = getDaysSinceDonation(b.lastDonationDate) ?? 9999;
      return bDays - aDays;
    });
  }, [
    donors,
    selectedGroup,
    includeCompatible,
    selectedUnit,
    currentVolunteer.hallUnit,
    eligibilityFilter,
    searchQuery,
  ]);

  const handleStartCall = (donor: Donor) => {
    const res = startCallingDonor(donor.id);
    if (!res.success) {
      void showAlert(res.message || "Unable to start call.", "Donor Locked");
      return;
    }
    setActiveCallDonor(donor);
  };

  const handleQuickAssign = async (donor: Donor) => {
    if (!targetRequest) return;
    const res = assignDonorToBag(targetRequest.id, targetBagNumber, donor.id);
    if (res.success) {
      await showAlert(
        `Assigned ${donor.name} to ${targetRequest.hospital} (Bag #${targetBagNumber}) successfully!`,
        "Donor Assigned",
      );
      router.push("/blood-requests");
    } else {
      void showAlert(res.message || "Failed to assign donor.", "Assignment Failed");
    }
  };

  return (
    <div className="space-y-5">
      {/* Target Request Banner (if searching for a specific request) */}
      {targetRequest && (
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-900 rounded-2xl p-5 text-white shadow-md border border-blue-600 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in duration-200">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
                Target: {targetRequest.id}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-600">
                {targetRequest.isPlasma ? <Sparkles className="size-3" /> : <Droplet className="size-3" />}
                <span>
                  {targetRequest.bloodGroup} {targetRequest.isPlasma ? "Plasma" : "Blood"}
                </span>
              </span>
              {otherSearchers.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/90 text-white">
                  <Eye className="size-3" />
                  <span>
                    Also searching: {otherSearchers.map((v) => `${v.name} (${getShortHallUnit(v.hallUnit)})`).join(", ")}
                  </span>
                </span>
              )}
            </div>
            <h2 className="text-lg font-black flex items-center gap-2">
              <Building2 className="size-5 text-blue-200 shrink-0" />
              <span>{targetRequest.hospital}</span>
            </h2>
            <p className="text-xs text-blue-100">
              Patient: <strong>{targetRequest.patientName}</strong> ({targetRequest.reason}) • Fulfilling Bag #{targetBagNumber}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/blood-requests"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/20 text-white hover:bg-white/30 text-xs font-bold transition"
            >
              <ArrowLeft className="size-3.5" />
              <span>Back to Requests</span>
            </Link>
          </div>
        </div>
      )}

      {/* Header Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-dark dark:text-white flex items-center gap-2">
            <Search className="size-6 text-rose-600" />
            <span>Search Blood Donors</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
              DU Unit Registry
            </span>
          </h1>
          <p className="text-xs text-dark-5 dark:text-dark-6 mt-1">
            Find eligible Dhaka University student donors, initiate locked phone calls, and log feedback comments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/donors"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white dark:bg-dark-2 border border-stroke dark:border-dark-3 text-xs font-bold text-dark dark:text-white hover:bg-gray-1 dark:hover:bg-dark-3 transition"
          >
            <Users className="size-3.5" />
            <span>Donors Directory</span>
          </Link>
          <Link
            href="/blood-requests?new=true"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition"
          >
            <Plus className="size-3.5" />
            <span>Record Request</span>
          </Link>
        </div>
      </div>

      {/* Advanced Filter Box */}
      <div className="bg-white dark:bg-dark-2 p-4 sm:p-5 rounded-2xl border border-stroke dark:border-dark-3 shadow-xs space-y-4">
        {/* Blood Group Select Pills + Unit Scope */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-dark dark:text-white flex items-center gap-1">
                <Droplet className="size-3.5 text-rose-600" />
                <span>Blood Group:</span>
              </label>
              {selectedGroup !== "all" && (
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-dark-5 dark:text-dark-6 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCompatible}
                    onChange={(e) => setIncludeCompatible(e.target.checked)}
                    className="rounded border-stroke text-rose-600 focus:ring-rose-500"
                  />
                  <span>Include compatible groups</span>
                </label>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setSelectedGroup("all")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  selectedGroup === "all"
                    ? "bg-dark text-white dark:bg-white dark:text-dark shadow-xs"
                    : "bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6 hover:bg-gray-3"
                }`}
              >
                All
              </button>
              {BLOOD_GROUPS.map((bg) => (
                <button
                  key={bg}
                  onClick={() => setSelectedGroup(bg)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    selectedGroup === bg
                      ? "bg-rose-600 text-white shadow-sm ring-2 ring-rose-400/50"
                      : "bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Unit Scope Toggle */}
          <div className="inline-flex p-1 rounded-xl bg-gray-1 dark:bg-dark-3 border border-stroke dark:border-dark-4 self-start lg:self-end shrink-0">
            <button
              type="button"
              onClick={() => setSelectedUnit(currentVolunteer.hallUnit)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                selectedUnit === currentVolunteer.hallUnit
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              My Unit
            </button>
            <button
              type="button"
              onClick={() => setSelectedUnit("other")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                selectedUnit === "other"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              Other Units
            </button>
            <button
              type="button"
              onClick={() => setSelectedUnit("all")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                selectedUnit === "all"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              All
            </button>
          </div>
        </div>

        {/* Secondary Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-3 border-t border-stroke dark:border-dark-3 items-end">
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-bold text-dark-5 dark:text-dark-6 mb-1.5">
              Badhon Unit
            </label>
            <div className="relative">
              <select
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className="w-full appearance-none rounded-xl border border-stroke dark:border-dark-4 bg-gray-1/70 dark:bg-dark-3 pl-3.5 pr-9 py-2.5 text-xs font-semibold text-dark dark:text-white outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-500/15 transition cursor-pointer"
              >
                <option value="all">All Units</option>
                <option value="other">Other Units (Excluding {getShortHallUnit(currentVolunteer.hallUnit)})</option>
                {HALL_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
              <ChevronDown className="size-3.5 text-dark-5 dark:text-dark-6 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-bold text-dark-5 dark:text-dark-6 mb-1.5">
              Eligibility Status
            </label>
            <div className="relative">
              <select
                value={eligibilityFilter}
                onChange={(e) => setEligibilityFilter(e.target.value)}
                className="w-full appearance-none rounded-xl border border-stroke dark:border-dark-4 bg-gray-1/70 dark:bg-dark-3 pl-3.5 pr-9 py-2.5 text-xs font-semibold text-dark dark:text-white outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-500/15 transition cursor-pointer"
              >
                <option value="ready">Ready (90+ Days Cooldown)</option>
                <option value="all">All Donors (Inc. Cooldown)</option>
              </select>
              <ChevronDown className="size-3.5 text-dark-5 dark:text-dark-6 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="sm:col-span-5 flex items-end gap-2">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-dark-5 dark:text-dark-6 mb-1.5">
                Search Keyword
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Name, dept, session, phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-stroke dark:border-dark-4 bg-gray-1/70 dark:bg-dark-3 pl-9 pr-3.5 py-2.5 text-xs font-medium text-dark dark:text-white outline-none focus:border-rose-600 focus:ring-2 focus:ring-rose-500/15 transition"
                />
                <Search className="size-3.5 text-gray-4 absolute left-3 top-1/2 -translate-y-1/2" />
              </div>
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
      </div>

      {/* Results Count & Call Lock Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2 px-1">
        <p className="text-dark-5 dark:text-dark-6 font-medium">
          Found <strong>{filteredDonors.length}</strong> donors matching criteria
        </p>

        <div className="flex items-center gap-3 text-[11px] text-dark-5 dark:text-dark-6">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-emerald-600" />
            <span>Ready to Donate</span>
          </span>
          <span className="flex items-center gap-1.5">
            <Lock className="size-3 text-amber-600" />
            <span>Locked / In Call</span>
          </span>
        </div>
      </div>

      {/* Donors Grid or Compact List */}
      {filteredDonors.length > 0 ? (
        viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDonors.map((donor) => (
              <DonorCard
                key={donor.id}
                donor={donor}
                onCall={handleStartCall}
                onQuickAssign={targetRequest ? handleQuickAssign : undefined}
                activeRequestId={targetRequest?.id}
              />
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

                  <div className="flex items-center gap-2 shrink-0">
                    {targetRequest && (
                      <button
                        type="button"
                        onClick={() => handleQuickAssign(donor)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
                      >
                        Assign
                      </button>
                    )}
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
        )
      ) : (
        <div className="bg-white dark:bg-dark-2 p-12 rounded-2xl border border-stroke dark:border-dark-3 text-center space-y-3">
          <Droplet className="size-10 text-rose-500 mx-auto" />
          <h3 className="text-base font-bold text-dark dark:text-white">
            No donors found matching the selected filters
          </h3>
          <p className="text-xs text-dark-5 dark:text-dark-6 max-w-sm mx-auto">
            Try switching to &quot;All&quot; or expanding eligibility to include donors in recent cooldown.
          </p>
          <button
            onClick={() => {
              setSelectedGroup("all");
              setSelectedUnit("all");
              setEligibilityFilter("all");
              setIncludeCompatible(false);
              setSearchQuery("");
            }}
            className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
          >
            Reset all filters
          </button>
        </div>
      )}

      {/* Call & Lock Modal */}
      <CallDonorModal
        donor={activeCallDonor}
        activeRequestId={targetRequest?.id}
        activeBagNumber={targetBagNumber}
        onClose={() => setActiveCallDonor(null)}
      />
    </div>
  );
}

export default function SearchBloodPage() {
  return (
    <Suspense>
      <SearchBloodContent />
    </Suspense>
  );
}
