import {
  BagSlot,
  BloodGroup,
  BloodRequest,
  CallLog,
  CallOutcome,
  Donor,
  HallUnit,
  RequestStatus,
  UrgencyLevel,
  VolunteerMember,
} from "@/types/badhon";

export function mapCallLog(log: {
  id: string;
  volunteerId: string;
  volunteerName: string;
  volunteerHall: string;
  calledAt: Date;
  outcome: string;
  notes: string | null;
}): CallLog {
  return {
    id: log.id,
    volunteerId: log.volunteerId,
    volunteerName: log.volunteerName,
    volunteerHall: log.volunteerHall,
    timestamp: log.calledAt.toISOString(),
    outcome: log.outcome as CallOutcome,
    comment: log.notes || "",
  };
}

export function mapDonor(donor: {
  id: string;
  name: string;
  phone: string;
  bloodGroup: string;
  hallUnit: string;
  department: string;
  session: string;
  lastDonationDate: string | null;
  totalDonations: number;
  isAvailable: boolean;
  callLogs?: Array<{
    id: string;
    volunteerId: string;
    volunteerName: string;
    volunteerHall: string;
    calledAt: Date;
    outcome: string;
    notes: string | null;
  }>;
  activeLock?: {
    lockedByUserId: string;
    lockedByUserName: string;
    lockedByUserHall: string;
    lockedAt: Date;
    expiresAt: Date;
  } | null;
}): Donor {
  const now = Date.now();
  const lock = donor.activeLock && donor.activeLock.expiresAt.getTime() > now
    ? {
        lockedByVolunteerId: donor.activeLock.lockedByUserId,
        lockedByVolunteerName: donor.activeLock.lockedByUserName,
        lockedByVolunteerHall: donor.activeLock.lockedByUserHall,
        lockedAt: donor.activeLock.lockedAt.toISOString(),
        expiresAt: donor.activeLock.expiresAt.toISOString(),
      }
    : null;

  return {
    id: donor.id,
    name: donor.name,
    phone: donor.phone,
    bloodGroup: donor.bloodGroup as BloodGroup,
    hallUnit: donor.hallUnit as HallUnit,
    department: donor.department,
    session: donor.session,
    lastDonationDate: donor.lastDonationDate,
    totalDonations: donor.totalDonations,
    isAvailable: donor.isAvailable,
    currentLock: lock,
    callHistory: (donor.callLogs || []).map(mapCallLog),
  };
}

export function mapBloodRequest(req: {
  id: string;
  patientName: string;
  hospital: string;
  contactPerson: string;
  contactPhone: string;
  bloodGroup: string;
  isPlasma: boolean;
  totalBags: number;
  managedBags: number;
  urgency: string;
  dateNeeded: string;
  reason: string;
  notes: string | null;
  status: string;
  cancellationReason: string | null;
  visibleUnits: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: { name: string; hallUnit: string } | null;
  managedBy?: { id: string; name: string; hallUnit: string } | null;
  bagSlots: Array<{
    bagNumber: number;
    donorId: string | null;
    donorName: string | null;
    donorPhone: string | null;
    donorHall: string | null;
    assignedAt: Date | null;
    managedById: string | null;
    managedBy?: { name: string } | null;
    status: string;
  }>;
}): BloodRequest {
  let parsedUnits: HallUnit[] = [];
  try {
    const raw = JSON.parse(req.visibleUnits || "[]");
    if (Array.isArray(raw)) parsedUnits = raw as HallUnit[];
  } catch {
    parsedUnits = [];
  }

  const assignedBags: BagSlot[] = [...req.bagSlots]
    .sort((a, b) => a.bagNumber - b.bagNumber)
    .map((slot) => ({
      bagNumber: slot.bagNumber,
      donorId: slot.donorId || undefined,
      donorName: slot.donorName || undefined,
      donorPhone: slot.donorPhone || undefined,
      donorHall: slot.donorHall || undefined,
      assignedAt: slot.assignedAt ? slot.assignedAt.toISOString() : undefined,
      managedByVolunteerId: slot.managedById || undefined,
      managedByVolunteerName: slot.managedBy?.name || undefined,
      status: slot.status as BagSlot["status"],
    }));

  return {
    id: req.id,
    patientName: req.patientName,
    hospital: req.hospital,
    contactPerson: req.contactPerson,
    contactPhone: req.contactPhone,
    bloodGroup: req.bloodGroup as BloodGroup,
    isPlasma: req.isPlasma,
    totalBags: req.totalBags,
    managedBags: req.managedBags,
    urgency: req.urgency as UrgencyLevel,
    dateNeeded: req.dateNeeded,
    reason: req.reason,
    notes: req.notes || undefined,
    status: req.status as RequestStatus,
    cancellationReason: req.cancellationReason || undefined,
    assignedBags,
    createdAt: req.createdAt.toISOString(),
    createdByVolunteerName: req.createdBy?.name || "DU Badhon",
    createdByVolunteerHall: req.createdBy?.hallUnit || undefined,
    visibleUnits: parsedUnits,
    managedByVolunteerId: req.managedBy?.id || undefined,
    managedByVolunteerName: req.managedBy?.name || undefined,
    managedByVolunteerHall: req.managedBy?.hallUnit || undefined,
    completedAt: req.status === "completed" ? req.updatedAt.toISOString() : undefined,
    cancelledAt: req.status === "cancelled" ? req.updatedAt.toISOString() : undefined,
  };
}

export function mapVolunteer(user: {
  id: string;
  name: string;
  studentId: string;
  hallUnit: string;
  phone: string;
  role: string;
  avatarBg: string;
  department: string;
  bloodGroup: string | null;
}): VolunteerMember {
  return {
    id: user.id,
    name: user.name,
    studentId: user.studentId,
    hallUnit: user.hallUnit as HallUnit,
    phone: user.phone,
    role: user.role,
    avatarBg: user.avatarBg,
    department: user.department,
    bloodGroup: (user.bloodGroup as BloodGroup) || undefined,
  };
}
