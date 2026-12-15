import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { mapBloodRequest, mapDonor, mapVolunteer } from "@/lib/badhon-mappers";
import { ALL_BLOOD_GROUPS, isRequestVisibleToUnit } from "@/types/badhon";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSession();

    // Public unauthenticated summary for the landing page (no PII / phone numbers)
    if (!session) {
      const [donors, activeRequests, completedAgg] = await Promise.all([
        db.donor.findMany({
          select: { bloodGroup: true, lastDonationDate: true },
        }),
        db.bloodRequest.findMany({
          where: { status: { in: ["active", "partially_managed"] } },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: {
            id: true,
            bloodGroup: true,
            isPlasma: true,
            hospital: true,
            urgency: true,
            reason: true,
            managedBags: true,
            totalBags: true,
          },
        }),
        db.bloodRequest.aggregate({
          where: { status: "completed" },
          _sum: { managedBags: true },
        }),
      ]);

      const now = Date.now();
      const readyDonorsByGroup: Record<string, number> = {};
      for (const bg of ALL_BLOOD_GROUPS) {
        readyDonorsByGroup[bg] = donors.filter((d) => {
          if (d.bloodGroup !== bg) return false;
          if (!d.lastDonationDate) return true;
          const t = new Date(d.lastDonationDate).getTime();
          if (isNaN(t)) return true;
          return Math.floor(Math.max(0, now - t) / (1000 * 60 * 60 * 24)) >= 90;
        }).length;
      }

      return NextResponse.json({
        authenticated: false,
        publicSummary: {
          readyDonorsByGroup,
          urgentRequests: activeRequests,
          totalBagsCompleted: completedAgg._sum.managedBags || 0,
        },
      });
    }

    const isAdmin = session.role === "ADMIN";

    const [users, donors, requests] = await Promise.all([
      db.user.findMany({
        where: isAdmin
          ? { isActive: true }
          : { isActive: true, hallUnit: session.hallUnit },
        orderBy: { name: "asc" },
      }),
      db.donor.findMany({
        where: isAdmin ? undefined : { hallUnit: session.hallUnit },
        include: {
          callLogs: { orderBy: { calledAt: "desc" }, take: 20 },
          activeLock: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      db.bloodRequest.findMany({
        include: {
          createdBy: { select: { name: true, hallUnit: true } },
          managedBy: { select: { id: true, name: true, hallUnit: true } },
          bagSlots: {
            include: { managedBy: { select: { name: true } } },
            orderBy: { bagNumber: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const mappedRequests = requests.map(mapBloodRequest);
    const visibleRequests = isAdmin
      ? mappedRequests
      : mappedRequests.filter((r) => isRequestVisibleToUnit(r, session.hallUnit));

    return NextResponse.json({
      authenticated: true,
      volunteers: users.map(mapVolunteer),
      donors: donors.map(mapDonor),
      bloodRequests: visibleRequests,
    });
  } catch (error) {
    console.error("GET /api/badhon/state error:", error);
    return NextResponse.json(
      { error: "Failed to load Badhon state" },
      { status: 500 },
    );
  }
}
