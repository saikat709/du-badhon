"use client";

import { NewRequestModal } from "@/components/BloodRequests/NewRequestModal";
import { RequestCard } from "@/components/BloodRequests/RequestCard";
import { RequestDetailsModal } from "@/components/BloodRequests/RequestDetailsModal";
import { useBadhon } from "@/context/badhon-context";
import { useDialog } from "@/components/ui/dialog-provider";
import { ALL_BLOOD_GROUPS, ALL_HALL_UNITS, BloodGroup, BloodRequest, isRequestVisibleToUnit } from "@/types/badhon";
import {
  Building2,
  Droplet,
  Eye,
  HeartHandshake,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useMemo, useState } from "react";

const BLOOD_GROUPS = ALL_BLOOD_GROUPS;

function BloodRequestsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showPrompt } = useDialog();
  const {
    bloodRequests,
    currentVolunteer,
    addBloodRequest,
    unassignDonorFromBag,
    markRequestCompleted,
    markRequestCancelled,
  } = useBadhon();

  const [isNewModalOpen, setIsNewModalOpen] = useState(
    () => searchParams.get("new") === "true",
  );

  useEffect(() => {
    if (searchParams.get("new") === "true") {
      setIsNewModalOpen(true);
    }
  }, [searchParams]);
  const [selectedRequest, setSelectedRequest] = useState<BloodRequest | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [groupFilter, setGroupFilter] = useState<string>("all");
  const [visibilityScope, setVisibilityScope] = useState<"visible" | "own" | "all">("visible");
  const [searchQuery, setSearchQuery] = useState("");

  const handleCloseNewModal = () => {
    setIsNewModalOpen(false);
    if (searchParams.get("new") === "true") {
      router.replace("/blood-requests", { scroll: false });
    }
  };

  // Derived filtered requests
  const filteredRequests = useMemo(() => {
    const filtered = bloodRequests.filter((req) => {
      // Unit Visibility Scope:
      if (visibilityScope === "visible" && !isRequestVisibleToUnit(req, currentVolunteer.hallUnit)) {
        return false;
      }
      if (visibilityScope === "own" && req.createdByVolunteerHall !== currentVolunteer.hallUnit) {
        return false;
      }

      // Status filter
      if (statusFilter === "active" && req.status !== "active" && req.status !== "partially_managed") {
        return false;
      }
      if (statusFilter === "managed" && req.status !== "managed") return false;
      if (statusFilter === "completed" && req.status !== "completed") return false;
      if (statusFilter === "cancelled" && req.status !== "cancelled") return false;

      // Group filter
      if (groupFilter !== "all" && req.bloodGroup !== groupFilter) return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesHospital = req.hospital.toLowerCase().includes(q);
        const matchesPatient = req.patientName.toLowerCase().includes(q);
        const matchesReason = req.reason.toLowerCase().includes(q);
        const matchesPhone = req.contactPhone.includes(q);
        const matchesId = req.id.toLowerCase().includes(q);
        const matchesCreator = req.createdByVolunteerName.toLowerCase().includes(q);
        const matchesCreatorUnit = (req.createdByVolunteerHall || "").toLowerCase().includes(q);
        if (
          !matchesHospital &&
          !matchesPatient &&
          !matchesReason &&
          !matchesPhone &&
          !matchesId &&
          !matchesCreator &&
          !matchesCreatorUnit
        ) {
          return false;
        }
      }

      return true;
    });

    const STATUS_ORDER: Record<string, number> = {
      active: 0,
      partially_managed: 1,
      managed: 2,
      completed: 3,
      cancelled: 4,
    };

    return [...filtered].sort((a, b) => {
      const rankA = STATUS_ORDER[a.status] ?? 5;
      const rankB = STATUS_ORDER[b.status] ?? 5;
      if (rankA !== rankB) return rankA - rankB;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [bloodRequests, visibilityScope, currentVolunteer.hallUnit, statusFilter, groupFilter, searchQuery]);

  // Counts for scope indicators
  const scopeCounts = useMemo(() => {
    const visibleCount = bloodRequests.filter((r) =>
      isRequestVisibleToUnit(r, currentVolunteer.hallUnit),
    ).length;
    const ownCount = bloodRequests.filter(
      (r) => r.createdByVolunteerHall === currentVolunteer.hallUnit,
    ).length;
    const totalCount = bloodRequests.length;
    return { visibleCount, ownCount, totalCount };
  }, [bloodRequests, currentVolunteer.hallUnit]);

  // Stats calculation
  const stats = useMemo(() => {
    const total = bloodRequests.length;
    const active = bloodRequests.filter(
      (r) => r.status === "active" || r.status === "partially_managed",
    ).length;
    const managed = bloodRequests.filter((r) => r.status === "managed").length;
    const completed = bloodRequests.filter((r) => r.status === "completed").length;
    const totalBagsNeeded = bloodRequests
      .filter((r) => r.status === "active" || r.status === "partially_managed")
      .reduce((sum, r) => sum + (r.totalBags - r.managedBags), 0);
    return { total, active, managed, completed, totalBagsNeeded };
  }, [bloodRequests]);

  return (
    <div className="space-y-6">
      {/* Page Title & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-dark dark:text-white flex items-center gap-2">
            <HeartHandshake className="size-7 text-rose-600" />
            <span>Blood & Plasma Requests</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400">
              DU Badhon Unit
            </span>
          </h1>
          <p className="text-xs text-dark-5 dark:text-dark-6 mt-1">
            Track active emergency blood requirements across hospitals and coordinate donor assignments.
          </p>
        </div>

        <button
          onClick={() => setIsNewModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition active:scale-95"
        >
          <Plus className="size-4" />
          <span>Record New Blood Request</span>
        </button>
      </div>

      {/* Metrics Header */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-dark-2 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-xs">
          <p className="text-xs text-dark-5 dark:text-dark-6 font-medium">Active Requests</p>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-1">
            {stats.active}
          </p>
          <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5">
            {stats.totalBagsNeeded} bags currently needed
          </p>
        </div>

        <div className="bg-white dark:bg-dark-2 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-xs">
          <p className="text-xs text-dark-5 dark:text-dark-6 font-medium">Ready / Managed</p>
          <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
            {stats.managed}
          </p>
          <p className="text-[11px] text-dark-5 dark:text-dark-6 mt-0.5">Donors locked & confirmed</p>
        </div>

        <div className="bg-white dark:bg-dark-2 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-xs">
          <p className="text-xs text-dark-5 dark:text-dark-6 font-medium">Successfully Donated</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            {stats.completed}
          </p>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-0.5">
            Completed donations
          </p>
        </div>

        <div className="bg-white dark:bg-dark-2 p-4 rounded-xl border border-stroke dark:border-dark-3 shadow-xs">
          <p className="text-xs text-dark-5 dark:text-dark-6 font-medium">Total Recorded</p>
          <p className="text-2xl font-black text-dark dark:text-white mt-1">{stats.total}</p>
          <p className="text-[11px] text-dark-5 dark:text-dark-6 mt-0.5">All time records</p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-dark-2 p-3.5 sm:p-4 rounded-2xl border border-stroke dark:border-dark-3 space-y-3.5 shadow-xs">
        {/* Unit Visibility Scope Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-stroke dark:border-dark-3">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600">
              <Building2 className="size-3.5" />
            </span>
            <div>
              <span className="text-xs font-bold text-dark dark:text-white block leading-tight">
                Hall Unit Access Scope
              </span>
              <span className="text-[10px] text-dark-5 dark:text-dark-6">
                Active unit: <strong>{currentVolunteer.hallUnit}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-gray-1 dark:bg-dark-3 self-start sm:self-auto">
            <button
              onClick={() => setVisibilityScope("own")}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                visibilityScope === "own"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              <ShieldCheck className="size-3" />
              <span>My Unit ({scopeCounts.ownCount})</span>
            </button>
            <button
              onClick={() => setVisibilityScope("visible")}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                visibilityScope === "visible"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "text-dark-5 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              <Eye className="size-3" />
              <span>All ({scopeCounts.visibleCount})</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Tabs: Wrap naturally on mobile, tabs on desktop */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "all", label: "All Requests", count: stats.total },
              { id: "active", label: "Active", count: stats.active },
              { id: "managed", label: "Managed", count: stats.managed },
              { id: "completed", label: "Completed", count: stats.completed },
              { id: "cancelled", label: "Cancelled" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 ${
                  statusFilter === tab.id
                    ? "bg-rose-600 text-white shadow-xs"
                    : "bg-gray-1 hover:bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6 dark:hover:bg-dark-4 hover:text-dark dark:hover:text-white"
                }`}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                      statusFilter === tab.id
                        ? "bg-white/25 text-white"
                        : "bg-dark/10 dark:bg-white/10 text-dark-5 dark:text-dark-6"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="w-full md:w-72 relative shrink-0">
            <input
              type="text"
              placeholder="Search hospital, patient, creator..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-stroke bg-gray-1 dark:bg-dark-3 pl-9 pr-3.5 py-2 text-xs text-dark dark:text-white outline-none focus:border-rose-600 placeholder:text-dark-5 dark:placeholder:text-dark-6"
            />
            <Search className="size-3.5 text-gray-4 absolute left-3 top-2.5" />
          </div>
        </div>

        {/* Blood Group Filter: Wrap into an accessible pill grid on mobile */}
        <div className="pt-2.5 border-t border-stroke dark:border-dark-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-dark-5 dark:text-dark-6 inline-flex items-center gap-1">
              <Droplet className="size-3 text-rose-500" />
              <span>Blood Group:</span>
            </span>
            {groupFilter !== "all" && (
              <button
                onClick={() => setGroupFilter("all")}
                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
              >
                Clear Group Filter
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setGroupFilter("all")}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition flex-1 sm:flex-initial text-center ${
                groupFilter === "all"
                  ? "bg-dark text-white dark:bg-white dark:text-dark shadow-2xs"
                  : "bg-gray-1 hover:bg-gray-2 text-dark-5 dark:bg-dark-3 dark:text-dark-6 hover:text-dark dark:hover:text-white"
              }`}
            >
              All Groups
            </button>
            {BLOOD_GROUPS.map((bg) => (
              <button
                key={bg}
                onClick={() => setGroupFilter(bg)}
                className={`flex-1 sm:flex-initial min-w-[38px] px-2.5 py-1 rounded-lg text-xs font-black transition text-center ${
                  groupFilter === bg
                    ? "bg-rose-600 text-white shadow-xs"
                    : "bg-gray-1 hover:bg-rose-50 hover:text-rose-600 text-dark-5 dark:bg-dark-3 dark:text-dark-6 dark:hover:bg-rose-950/40"
                }`}
              >
                {bg}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Requests Grid */}
      {filteredRequests.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredRequests.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              onOpenDetails={(req) => setSelectedRequest(req)}
              onMarkCompleted={(id) => markRequestCompleted(id)}
              onCancelRequest={async (id) => {
                const reason = await showPrompt(
                  "Enter the reason for cancelling this blood request:",
                  "e.g. Arranged from another source",
                  "Cancel Blood Request",
                );
                if (reason && reason.trim()) markRequestCancelled(id, reason.trim());
              }}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-dark-2 p-12 rounded-2xl border border-stroke dark:border-dark-3 text-center space-y-3">
          <Search className="size-10 text-gray-4 mx-auto" />
          <h3 className="text-base font-bold text-dark dark:text-white">
            No blood requests match your current filters
          </h3>
          <p className="text-xs text-dark-5 dark:text-dark-6 max-w-sm mx-auto">
            Try resetting your status or blood group filters, or record a new blood request.
          </p>
          <button
            onClick={() => {
              setStatusFilter("all");
              setGroupFilter("all");
              setSearchQuery("");
            }}
            className="text-xs font-bold text-rose-600 hover:underline"
          >
            Clear all filters
          </button>
        </div>
      )}

      {/* New Request Modal */}
      <NewRequestModal
        isOpen={isNewModalOpen}
        onClose={handleCloseNewModal}
        onSubmit={(data) => {
          addBloodRequest(data);
          handleCloseNewModal();
        }}
      />

      {/* Details & Bag Management Modal */}
      <RequestDetailsModal
        request={selectedRequest}
        onClose={() => setSelectedRequest(null)}
        onUnassignBag={(reqId, bagNum) => {
          unassignDonorFromBag(reqId, bagNum);
          setSelectedRequest((prev) =>
            prev && prev.id === reqId
              ? {
                  ...prev,
                  managedBags: Math.max(0, prev.managedBags - 1),
                  assignedBags: prev.assignedBags.map((b) =>
                    b.bagNumber === bagNum
                      ? { bagNumber: bagNum, status: "pending" as const }
                      : b,
                  ),
                }
              : prev,
          );
        }}
        onMarkCompleted={(reqId, note) => {
          markRequestCompleted(reqId, note);
        }}
        onCancelRequest={(reqId, reason) => {
          markRequestCancelled(reqId, reason);
        }}
      />
    </div>
  );
}

export default function BloodRequestsPage() {
  return (
    <Suspense>
      <BloodRequestsContent />
    </Suspense>
  );
}
