import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getHostContext } from "@/lib/tenant";
import { mapBloodRequest, mapDonor, mapVolunteer } from "@/lib/badhon-mappers";
import { ALL_BLOOD_GROUPS, isRequestVisibleToUnit } from "@/types/badhon";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const hostCtx = getHostContext(req.headers.get("host"));

    // Public unauthenticated summary for the landing page (no PII / phone numbers)
    if (!session) {
      const tenantUni =
        hostCtx.mode === "tenant"
          ? await db.university.findUnique({
              where: { slug: hostCtx.slug },
              select: { id: true, name: true, shortName: true, slug: true },
            })
          : null;

      const uniFilter = tenantUni ? { universityId: tenantUni.id } : {};

      const [donors, activeRequests, completedAgg] = await Promise.all([
        db.donor.findMany({
          where: uniFilter,
          select: { bloodGroup: true, lastDonationDate: true },
        }),
        db.bloodRequest.findMany({
          where: { ...uniFilter, status: { in: ["active", "partially_managed"] } },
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
          where: { ...uniFilter, status: "completed" },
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
        university: tenantUni,
        publicSummary: {
          readyDonorsByGroup,
          urgentRequests: activeRequests,
          totalBagsCompleted: completedAgg._sum.managedBags || 0,
        },
      });
    }

    const isAdmin = session.role === "ADMIN";
    let universityId = session.universityId;

    if (!universityId) {
      const userRecord = await db.user.findUnique({
        where: { id: session.userId },
        select: { universityId: true },
      });
      universityId = userRecord?.universityId || undefined;
    }

    const uniWhere = universityId ? { universityId } : {};

    const [university, universityUnits, users, donors, requests] = await Promise.all([
      universityId
        ? db.university.findUnique({
            where: { id: universityId },
            select: { id: true, name: true, shortName: true, slug: true },
          })
        : Promise.resolve(null),
      universityId
        ? db.unit.findMany({
            where: { universityId, isActive: true },
            select: { id: true, name: true, shortName: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]),
      db.user.findMany({
        where: {
          isActive: true,
          ...uniWhere,
          ...(isAdmin ? {} : { hallUnit: session.hallUnit }),
        },
        orderBy: { name: "asc" },
      }),
      db.donor.findMany({
        where: {
          ...uniWhere,
          ...(isAdmin ? {} : { hallUnit: session.hallUnit }),
        },
        include: {
          callLogs: { orderBy: { calledAt: "desc" }, take: 20 },
          activeLock: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      db.bloodRequest.findMany({
        where: uniWhere,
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
      university,
      universityUnits,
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
