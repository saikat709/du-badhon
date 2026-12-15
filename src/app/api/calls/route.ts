import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { mapCallLog } from "@/lib/badhon-mappers";
import { sanitizeInputText } from "@/utils/security";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const donorId = sanitizeInputText(body.donorId, 80);
    const outcome = sanitizeInputText(body.outcome, 40);
    const comment = sanitizeInputText(body.comment, 500);
    const assignToRequestId = body.assignToRequestId ? sanitizeInputText(body.assignToRequestId, 80) : null;
    const bagNumber = typeof body.bagNumber === "number" ? body.bagNumber : null;

    if (!donorId || !outcome) {
      return NextResponse.json({ error: "donorId and outcome are required." }, { status: 400 });
    }

    const result = await db.$transaction(async (tx) => {
      const callLog = await tx.callLog.create({
        data: {
          donorId,
          volunteerId: session.userId,
          volunteerName: session.name,
          volunteerHall: session.hallUnit,
          outcome,
          notes: comment,
          requestId: assignToRequestId,
          bagNumber,
        },
      });

      await tx.callLock.deleteMany({ where: { donorId } });

      if (outcome === "ineligible") {
        await tx.donor.update({
          where: { id: donorId },
          data: { isAvailable: false },
        });
      }

      if (assignToRequestId && bagNumber != null && outcome === "agreed") {
        const donor = await tx.donor.findUnique({ where: { id: donorId } });
        if (donor) {
          await tx.bagSlot.updateMany({
            where: { requestId: assignToRequestId, bagNumber },
            data: {
              donorId: donor.id,
              donorName: donor.name,
              donorPhone: donor.phone,
              donorHall: donor.hallUnit,
              assignedAt: new Date(),
              managedById: session.userId,
              status: "assigned",
            },
          });

          const slots = await tx.bagSlot.findMany({ where: { requestId: assignToRequestId } });
          const managedCount = slots.filter((s) => s.donorId != null).length;
          const totalBags = slots.length;
          const newStatus =
            managedCount >= totalBags
              ? "managed"
              : managedCount > 0
                ? "partially_managed"
                : "active";

          await tx.bloodRequest.update({
            where: { id: assignToRequestId },
            data: {
              managedBags: managedCount,
              status: newStatus,
              managedById: session.userId,
            },
          });
        }
      }

      return callLog;
    });

    return NextResponse.json({ success: true, callLog: mapCallLog(result) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/calls error:", error);
    return NextResponse.json({ error: "Failed to log call outcome" }, { status: 500 });
  }
}
