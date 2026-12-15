"use client";

import { SAMPLE_VOLUNTEERS } from "@/data/badhon-seed";
import {
  BagSlot,
  BloodGroup,
  BloodRequest,
  CallLog,
  CallOutcome,
  Donor,
  HallUnit,
  UrgencyLevel,
  VolunteerMember,
} from "@/types/badhon";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface UniversityInfo {
  id: string;
  name: string;
  shortName: string;
  slug: string;
}

export interface UnitInfo {
  id: string;
  name: string;
  shortName: string;
}

export interface PublicSummary {
  readyDonorsByGroup: Record<string, number>;
  urgentRequests: Array<{
    id: string;
    bloodGroup: string;
    isPlasma: boolean;
    hospital: string;
    urgency: string;
    reason: string;
    managedBags: number;
    totalBags: number;
  }>;
  totalBagsCompleted: number;
}

interface BadhonContextType {
  volunteers: VolunteerMember[];
  currentVolunteer: VolunteerMember;
  switchVolunteer: (id: string) => void;
  donors: Donor[];
  bloodRequests: BloodRequest[];
  university: UniversityInfo | null;
  universityUnits: UnitInfo[];
  publicSummary: PublicSummary | null;
  activeCallingModalDonor: Donor | null;
  setActiveCallingModalDonor: (donor: Donor | null) => void;
  requestViewers: Record<string, { userId: string; name: string; hallUnit: string }[]>;
  pulseViewer: (requestId: string) => void;
  startCallingDonor: (donorId: string) => { success: boolean; message?: string };
  releaseCallingDonor: (donorId: string) => void;
  logCallOutcome: (
    donorId: string,
    outcome: CallOutcome,
    comment: string,
    assignToRequestId?: string,
    bagNumber?: number,
  ) => void;
  addBloodRequest: (data: {
    patientName: string;
    hospital: string;
    contactPerson: string;
    contactPhone: string;
    bloodGroup: BloodGroup;
    isPlasma: boolean;
    totalBags: number;
    urgency: UrgencyLevel;
    dateNeeded: string;
    reason: string;
    notes?: string;
    visibleUnits?: HallUnit[];
  }) => BloodRequest;
  assignDonorToBag: (
    requestId: string,
    bagNumber: number,
    donorId: string,
  ) => { success: boolean; message?: string };
  unassignDonorFromBag: (requestId: string, bagNumber: number) => void;
  confirmBagDonation: (requestId: string, bagNumber: number) => void;
  confirmBagDonated: (requestId: string, bagNumber: number) => void;
  updateVolunteerRole: (volunteerId: string, newRole: string) => void;
  addVolunteerMember: (data: Omit<VolunteerMember, "id">) => VolunteerMember;
  markRequestCompleted: (
    requestId: string,
    notes?: string,
    managedBy?: { id: string; name: string; hall: string },
  ) => void;
  markRequestCancelled: (
    requestId: string,
    reason: string,
    managedBy?: { id: string; name: string; hall: string },
  ) => void;
  addDonor: (donor: Omit<Donor, "id" | "callHistory" | "totalDonations" | "currentLock">) => Donor;
  resetToSampleData: () => void;
  refreshState: () => Promise<void>;
}

const BadhonContext = createContext<BadhonContextType | undefined>(undefined);

export const LOCK_TTL_MS = 10 * 60 * 1000;

export function isLockActive(lock: Donor["currentLock"]): boolean {
  if (!lock) return false;
  if (lock.expiresAt) {
    const exp = new Date(lock.expiresAt).getTime();
    if (!isNaN(exp)) return Date.now() < exp;
  }
  const lockTime = new Date(lock.lockedAt).getTime();
  if (isNaN(lockTime)) return false;
  return Date.now() - lockTime < LOCK_TTL_MS;
}

export function getDaysSinceDonation(lastDonationDate: string | null | undefined): number | null {
  if (!lastDonationDate) return null;
  const time = new Date(lastDonationDate).getTime();
  if (isNaN(time)) return null;
  return Math.floor(Math.max(0, Date.now() - time) / (1000 * 60 * 60 * 24));
}

export function isDonorEligible(lastDonationDate: string | null | undefined): boolean {
  const days = getDaysSinceDonation(lastDonationDate);
  if (days === null) return true;
  return days >= 90;
}

export function BadhonProvider({ children }: { children: React.ReactNode }) {
  const [volunteers, setVolunteers] = useState<VolunteerMember[]>(SAMPLE_VOLUNTEERS);
  const [currentVolunteer, setCurrentVolunteer] = useState<VolunteerMember>(SAMPLE_VOLUNTEERS[0]);
  const [donors, setDonors] = useState<Donor[]>([]);
  const [bloodRequests, setBloodRequests] = useState<BloodRequest[]>([]);
  const [university, setUniversity] = useState<UniversityInfo | null>(null);
  const [universityUnits, setUniversityUnits] = useState<UnitInfo[]>([]);
  const [publicSummary, setPublicSummary] = useState<PublicSummary | null>(null);
  const [activeCallingModalDonor, setActiveCallingModalDonor] = useState<Donor | null>(null);
  const [requestViewers, setRequestViewers] = useState<
    Record<string, { userId: string; name: string; hallUnit: string }[]>
  >({});

  const refreshState = useCallback(async () => {
    try {
      const res = await fetch("/api/badhon/state", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.university) setUniversity(data.university);
      if (data.authenticated) {
        if (Array.isArray(data.universityUnits)) setUniversityUnits(data.universityUnits);
        if (Array.isArray(data.volunteers)) setVolunteers(data.volunteers);
        if (Array.isArray(data.donors)) setDonors(data.donors);
        if (Array.isArray(data.bloodRequests)) setBloodRequests(data.bloodRequests);
      } else if (data.publicSummary) {
        setPublicSummary(data.publicSummary);
      }
    } catch {
      // Offline or transient network error
    }
  }, []);

  // Hydrate authenticated user + database state on mount
  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          setCurrentVolunteer((prev) => ({
            ...prev,
            id: data.user.id,
            name: data.user.name,
            phone: data.user.phone,
            role: data.user.role,
            hallUnit: data.user.hallUnit,
            department: data.user.department,
            studentId: data.user.studentId,
            avatarBg: data.user.avatarBg || prev.avatarBg,
          }));
        }
      })
      .catch(() => {});

    refreshState();
  }, [refreshState]);

  // Unified lightweight polling for locks, viewer presence, and state sync
  useEffect(() => {
    if (typeof window === "undefined") return;

    const syncLocksAndViewers = async () => {
      try {
        const [locksRes, viewersRes] = await Promise.all([
          fetch("/api/locks", { cache: "no-store" }),
          fetch("/api/requests/viewers", { cache: "no-store" }),
        ]);

        if (locksRes.ok) {
          const locksData = await locksRes.json();
          if (locksData.success && Array.isArray(locksData.locks)) {
            const lockMap = new Map<string, {
              donorId: string;
              lockedByUserId: string;
              lockedByUserName: string;
              lockedByUserHall: string;
              lockedAt: string;
              expiresAt: string;
            }>(locksData.locks.map((l: { donorId: string }) => [l.donorId, l]));

            setDonors((prev) =>
              prev.map((d) => {
                const sl = lockMap.get(d.id);
                if (sl) {
                  return {
                    ...d,
                    currentLock: {
                      lockedByVolunteerId: sl.lockedByUserId,
                      lockedByVolunteerName: sl.lockedByUserName,
                      lockedByVolunteerHall: sl.lockedByUserHall,
                      lockedAt: sl.lockedAt,
                      expiresAt: sl.expiresAt,
                    },
                  };
                }
                return d.currentLock ? { ...d, currentLock: null } : d;
              }),
            );
          }
        }

        if (viewersRes.ok) {
          const viewersData = await viewersRes.json();
          if (viewersData?.viewers) {
            setRequestViewers(viewersData.viewers);
          }
        }
      } catch {
        // Ignore transient network errors
      }
    };

    syncLocksAndViewers();
    const fastInterval = setInterval(syncLocksAndViewers, 6000);
    const stateInterval = setInterval(refreshState, 20000);
    return () => {
      clearInterval(fastInterval);
      clearInterval(stateInterval);
    };
  }, [refreshState]);

  const pulseViewer = (requestId: string) => {
    fetch(`/api/requests/${requestId}/viewers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).catch(() => {});
  };

  const switchVolunteer = (id: string) => {
    const found = volunteers.find((v) => v.id === id);
    if (found) setCurrentVolunteer(found);
  };

  const startCallingDonor = (donorId: string) => {
    const target = donors.find((d) => d.id === donorId);
    if (!target) return { success: false, message: "Donor not found." };

    if (
      target.currentLock &&
      target.currentLock.lockedByVolunteerId !== currentVolunteer.id &&
      isLockActive(target.currentLock)
    ) {
      const lockedTime = new Date(target.currentLock.lockedAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      return {
        success: false,
        message: `${target.currentLock.lockedByVolunteerName} is currently calling this donor (locked at ${lockedTime})!`,
      };
    }

    const now = new Date();
    const expires = new Date(now.getTime() + 180 * 1000);
    const newLock = {
      lockedByVolunteerId: currentVolunteer.id,
      lockedByVolunteerName: currentVolunteer.name,
      lockedByVolunteerHall: currentVolunteer.hallUnit,
      lockedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
    };

    setDonors((prev) => prev.map((d) => (d.id === donorId ? { ...d, currentLock: newLock } : d)));

    fetch("/api/locks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ donorId, ttlSeconds: 180 }),
    }).catch(() => {});

    return { success: true };
  };

  const releaseCallingDonor = (donorId: string) => {
    setDonors((prev) => prev.map((d) => (d.id === donorId ? { ...d, currentLock: null } : d)));
    fetch(`/api/locks?donorId=${encodeURIComponent(donorId)}`, { method: "DELETE" }).catch(() => {});
  };

  const logCallOutcome = (
    donorId: string,
    outcome: CallOutcome,
    comment: string,
    assignToRequestId?: string,
    bagNumber?: number,
  ) => {
    const newCallLog: CallLog = {
      id: `call-${Date.now()}`,
      volunteerId: currentVolunteer.id,
      volunteerName: currentVolunteer.name,
      volunteerHall: currentVolunteer.hallUnit,
      timestamp: new Date().toISOString(),
      outcome,
      comment: comment.trim(),
    };

    setDonors((prev) =>
      prev.map((d) =>
        d.id === donorId
          ? {
              ...d,
              currentLock: null,
              callHistory: [newCallLog, ...d.callHistory],
              notes: outcome === "ineligible" ? `Marked ineligible: ${comment}` : d.notes,
            }
          : d,
      ),
    );

    fetch("/api/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ donorId, outcome, comment, assignToRequestId, bagNumber }),
    })
      .then(() => refreshState())
      .catch(() => {});
  };

  const addBloodRequest = (data: {
    patientName: string;
    hospital: string;
    contactPerson: string;
    contactPhone: string;
    bloodGroup: BloodGroup;
    isPlasma: boolean;
    totalBags: number;
    urgency: UrgencyLevel;
    dateNeeded: string;
    reason: string;
    notes?: string;
    visibleUnits?: HallUnit[];
  }) => {
    const assignedBags: BagSlot[] = Array.from({ length: data.totalBags }, (_, i) => ({
      bagNumber: i + 1,
      status: "pending",
    }));
    const finalVisibleUnits =
      data.visibleUnits && data.visibleUnits.length > 0
        ? data.visibleUnits.includes(currentVolunteer.hallUnit)
          ? data.visibleUnits
          : [currentVolunteer.hallUnit, ...data.visibleUnits]
        : [currentVolunteer.hallUnit];

    const optimistic: BloodRequest = {
      id: `BR-temp-${Date.now()}`,
      ...data,
      visibleUnits: finalVisibleUnits,
      managedBags: 0,
      status: "active",
      assignedBags,
      createdAt: new Date().toISOString(),
      createdByVolunteerName: currentVolunteer.name,
      createdByVolunteerHall: currentVolunteer.hallUnit,
    };

    setBloodRequests((prev) => [optimistic, ...prev]);

    fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
      .then(() => refreshState())
      .catch(() => {});

    return optimistic;
  };

  const patchRequest = (requestId: string, payload: Record<string, unknown>) => {
    fetch(`/api/requests/${encodeURIComponent(requestId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(() => refreshState())
      .catch(() => {});
  };

  const assignDonorToBag = (requestId: string, bagNumber: number, donorId: string) => {
    const donor = donors.find((d) => d.id === donorId);
    if (!donor) return { success: false, message: "Donor not found." };

    setBloodRequests((prev) =>
      prev.map((req) => {
        if (req.id !== requestId) return req;
        const updatedBags = req.assignedBags.map((slot) =>
          slot.bagNumber === bagNumber
            ? {
                ...slot,
                donorId: donor.id,
                donorName: donor.name,
                donorPhone: donor.phone,
                donorHall: donor.hallUnit,
                assignedAt: new Date().toISOString(),
                managedByVolunteerId: currentVolunteer.id,
                managedByVolunteerName: currentVolunteer.name,
                status: "assigned" as const,
              }
            : slot,
        );
        const managedCount = updatedBags.filter((s) => s.donorId != null).length;
        return {
          ...req,
          assignedBags: updatedBags,
          managedBags: managedCount,
          status:
            managedCount >= req.totalBags
              ? ("managed" as const)
              : managedCount > 0
                ? ("partially_managed" as const)
                : ("active" as const),
        };
      }),
    );

    patchRequest(requestId, { action: "assign_bag", bagNumber, donorId });
    return { success: true };
  };

  const unassignDonorFromBag = (requestId: string, bagNumber: number) => {
    setBloodRequests((prev) =>
      prev.map((req) => {
        if (req.id !== requestId) return req;
        const updatedBags = req.assignedBags.map((slot) =>
          slot.bagNumber === bagNumber ? { bagNumber: slot.bagNumber, status: "pending" as const } : slot,
        );
        const managedCount = updatedBags.filter((s) => s.donorId != null).length;
        return {
          ...req,
          assignedBags: updatedBags,
          managedBags: managedCount,
          status:
            managedCount >= req.totalBags
              ? ("managed" as const)
              : managedCount > 0
                ? ("partially_managed" as const)
                : ("active" as const),
        };
      }),
    );
    patchRequest(requestId, { action: "unassign_bag", bagNumber });
  };

  const confirmBagDonation = (requestId: string, bagNumber: number) => {
    const today = new Date().toISOString().split("T")[0];
    const target = bloodRequests.find((r) => r.id === requestId);
    const bag = target?.assignedBags.find((b) => b.bagNumber === bagNumber);
    if (bag?.donorId) {
      setDonors((prev) =>
        prev.map((d) =>
          d.id === bag.donorId
            ? { ...d, lastDonationDate: today, totalDonations: d.totalDonations + 1, isAvailable: true }
            : d,
        ),
      );
    }
    setBloodRequests((prev) =>
      prev.map((req) => {
        if (req.id !== requestId) return req;
        const updatedBags = req.assignedBags.map((b) =>
          b.bagNumber === bagNumber ? { ...b, status: "donated" as const } : b,
        );
        const allDonated = updatedBags.every((b) => b.status === "donated");
        return {
          ...req,
          assignedBags: updatedBags,
          status: allDonated ? "completed" : req.status,
        };
      }),
    );
    patchRequest(requestId, { action: "confirm_bag", bagNumber });
  };

  const markRequestCompleted = (requestId: string, notes?: string) => {
    setBloodRequests((prev) =>
      prev.map((req) => (req.id === requestId ? { ...req, status: "completed" } : req)),
    );
    patchRequest(requestId, { action: "complete", notes });
  };

  const markRequestCancelled = (requestId: string, reason: string) => {
    setBloodRequests((prev) =>
      prev.map((req) =>
        req.id === requestId ? { ...req, status: "cancelled", cancellationReason: reason } : req,
      ),
    );
    patchRequest(requestId, { action: "cancel", reason });
  };

  const updateVolunteerRole = (volunteerId: string, newRole: string) => {
    setVolunteers((prev) =>
      prev.map((v) => (v.id === volunteerId ? { ...v, role: newRole } : v)),
    );
    if (currentVolunteer.id === volunteerId) {
      setCurrentVolunteer((prev) => ({ ...prev, role: newRole }));
    }
    fetch("/api/volunteers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ volunteerId, role: newRole }),
    })
      .then(() => refreshState())
      .catch(() => {});
  };

  const addVolunteerMember = (data: Omit<VolunteerMember, "id">): VolunteerMember => {
    const optimistic: VolunteerMember = { ...data, id: `vol-${Date.now()}` };
    setVolunteers((prev) => [optimistic, ...prev]);

    fetch("/api/volunteers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
      .then(() => refreshState())
      .catch(() => {});

    return optimistic;
  };

  const addDonor = (
    donorData: Omit<Donor, "id" | "callHistory" | "totalDonations" | "currentLock">,
  ) => {
    const optimistic: Donor = {
      ...donorData,
      id: `don-temp-${Date.now()}`,
      totalDonations: 0,
      currentLock: null,
      callHistory: [],
    };
    setDonors((prev) => [optimistic, ...prev]);

    fetch("/api/donors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(donorData),
    })
      .then(() => refreshState())
      .catch(() => {});

    return optimistic;
  };

  const resetToSampleData = () => {
    refreshState();
  };

  return (
    <BadhonContext.Provider
      value={{
        volunteers,
        currentVolunteer,
        switchVolunteer,
        donors,
        bloodRequests,
        university,
        universityUnits,
        publicSummary,
        activeCallingModalDonor,
        setActiveCallingModalDonor,
        requestViewers,
        pulseViewer,
        startCallingDonor,
        releaseCallingDonor,
        logCallOutcome,
        addBloodRequest,
        assignDonorToBag,
        unassignDonorFromBag,
        confirmBagDonation,
        confirmBagDonated: confirmBagDonation,
        updateVolunteerRole,
        addVolunteerMember,
        addDonor,
        markRequestCompleted,
        markRequestCancelled,
        resetToSampleData,
        refreshState,
      }}
    >
      {children}
    </BadhonContext.Provider>
  );
}

export function useBadhon() {
  const context = useContext(BadhonContext);
  if (!context) {
    throw new Error("useBadhon must be used within a BadhonProvider");
  }
  return context;
}
