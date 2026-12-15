import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { mapBloodRequest } from "@/lib/badhon-mappers";
import { sanitizeInputText } from "@/utils/security";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id: requestId } = await params;
    const body = await req.json();
    const action = body.action as string;

    const updated = await db.$transaction(async (tx) => {
      const existing = await tx.bloodRequest.findUnique({
        where: { id: requestId },
        include: { bagSlots: true },
      });
      if (!existing) return null;

      const today = new Date().toISOString().split("T")[0];

      if (action === "assign_bag") {
        const bagNumber = Number(body.bagNumber);
        const donorId = sanitizeInputText(body.donorId, 80);
        const donor = await tx.donor.findUnique({ where: { id: donorId } });
        if (!donor) throw new Error("Donor not found");

        await tx.bagSlot.updateMany({
          where: { requestId, bagNumber },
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
      } else if (action === "unassign_bag") {
        const bagNumber = Number(body.bagNumber);
        await tx.bagSlot.updateMany({
          where: { requestId, bagNumber },
          data: {
            donorId: null,
            donorName: null,
            donorPhone: null,
            donorHall: null,
            assignedAt: null,
            managedById: null,
            status: "pending",
          },
        });
      } else if (action === "confirm_bag") {
        const bagNumber = Number(body.bagNumber);
        const slot = existing.bagSlots.find((s) => s.bagNumber === bagNumber);
        if (slot?.donorId) {
          await tx.donor.update({
            where: { id: slot.donorId },
            data: {
              lastDonationDate: today,
              totalDonations: { increment: 1 },
              isAvailable: true,
            },
          });
          await tx.bagSlot.updateMany({
            where: { requestId, bagNumber },
            data: {
              status: "donated",
              managedById: slot.managedById || session.userId,
            },
          });
        }
      } else if (action === "complete") {
        const notes = sanitizeInputText(body.notes, 500);
        const donorIds = existing.bagSlots
          .map((s) => s.donorId)
          .filter((id): id is string => id != null);

        if (donorIds.length > 0) {
          await tx.donor.updateMany({
            where: { id: { in: donorIds } },
            data: { lastDonationDate: today, isAvailable: true },
          });
          for (const dId of donorIds) {
            await tx.donor.update({
              where: { id: dId },
              data: { totalDonations: { increment: 1 } },
            });
          }
          await tx.bagSlot.updateMany({
            where: { requestId, donorId: { not: null } },
            data: { status: "donated" },
          });
        }

        await tx.bloodRequest.update({
          where: { id: requestId },
          data: {
            status: "completed",
            notes: notes ? `${existing.notes || ""}\n${notes}`.trim() : existing.notes,
            managedById: existing.managedById || session.userId,
          },
        });
      } else if (action === "cancel") {
        const reason = sanitizeInputText(body.reason, 300);
        await tx.bloodRequest.update({
          where: { id: requestId },
          data: {
            status: "cancelled",
            cancellationReason: reason || "Cancelled by coordinator",
            managedById: existing.managedById || session.userId,
          },
        });
      }

      // Recompute bag counts & status for bag-level actions
      if (action === "assign_bag" || action === "unassign_bag" || action === "confirm_bag") {
        const slots = await tx.bagSlot.findMany({ where: { requestId } });
        const managedCount = slots.filter((s) => s.donorId != null).length;
        const allDonated = slots.length > 0 && slots.every((s) => s.status === "donated");
        const nextStatus = allDonated
          ? "completed"
          : managedCount >= existing.totalBags
            ? "managed"
            : managedCount > 0
              ? "partially_managed"
              : "active";

        await tx.bloodRequest.update({
          where: { id: requestId },
          data: {
            managedBags: managedCount,
            status: nextStatus,
            managedById: existing.managedById || session.userId,
          },
        });
      }

      return await tx.bloodRequest.findUnique({
        where: { id: requestId },
        include: {
          createdBy: { select: { name: true, hallUnit: true } },
          managedBy: { select: { id: true, name: true, hallUnit: true } },
          bagSlots: {
            include: { managedBy: { select: { name: true } } },
            orderBy: { bagNumber: "asc" },
          },
        },
      });
    });

    if (!updated) {
      return NextResponse.json({ error: "Blood request not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, request: mapBloodRequest(updated) });
  } catch (error) {
    console.error("PATCH /api/requests/[id] error:", error);
    return NextResponse.json({ error: "Failed to update blood request" }, { status: 500 });
  }
}
