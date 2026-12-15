import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { mapBloodRequest } from "@/lib/badhon-mappers";
import { sanitizeInputText, validateAndSanitizePhone } from "@/utils/security";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const patientName = sanitizeInputText(body.patientName, 100);
    const hospital = sanitizeInputText(body.hospital, 150);
    const contactPerson = sanitizeInputText(body.contactPerson || session.name, 100);
    const phoneCheck = validateAndSanitizePhone(body.contactPhone);
    const bloodGroup = sanitizeInputText(body.bloodGroup, 10);
    const urgency = sanitizeInputText(body.urgency || "Emergency (Immediate)", 50);
    const dateNeeded = sanitizeInputText(body.dateNeeded || new Date().toISOString().split("T")[0], 30);
    const reason = sanitizeInputText(body.reason, 200);
    const notes = sanitizeInputText(body.notes, 500);
    const totalBags = Math.min(10, Math.max(1, Number(body.totalBags) || 1));

    if (!patientName || !hospital || !bloodGroup || !reason || !phoneCheck.valid) {
      return NextResponse.json(
        { error: phoneCheck.error || "Missing required blood request fields." },
        { status: 400 },
      );
    }

    const rawUnits = Array.isArray(body.visibleUnits) ? body.visibleUnits : [];

    // Restrict visibleUnits strictly to units belonging to the user's university
    let allowedUnitNames: Set<string> | null = null;
    if (session.universityId) {
      const uniUnits = await db.unit.findMany({
        where: { universityId: session.universityId, isActive: true },
        select: { name: true },
      });
      allowedUnitNames = new Set(uniUnits.map((u) => u.name));
    }

    const filteredRaw = allowedUnitNames
      ? rawUnits.filter((u: string) => allowedUnitNames!.has(u))
      : rawUnits;

    const finalUnits = filteredRaw.length > 0
      ? (filteredRaw.includes(session.hallUnit) ? filteredRaw : [session.hallUnit, ...filteredRaw])
      : [session.hallUnit];

    const created = await db.bloodRequest.create({
      data: {
        patientName,
        hospital,
        contactPerson,
        contactPhone: phoneCheck.sanitized,
        bloodGroup,
        isPlasma: Boolean(body.isPlasma),
        totalBags,
        managedBags: 0,
        urgency,
        dateNeeded,
        reason,
        notes: notes || null,
        status: "active",
        visibleUnits: JSON.stringify(finalUnits),
        universityId: session.universityId || null,
        unitId: session.unitId || null,
        createdById: session.userId,
        bagSlots: {
          create: Array.from({ length: totalBags }, (_, i) => ({
            bagNumber: i + 1,
            status: "pending",
          })),
        },
      },
      include: {
        createdBy: { select: { name: true, hallUnit: true } },
        managedBy: { select: { id: true, name: true, hallUnit: true } },
        bagSlots: { include: { managedBy: { select: { name: true } } } },
      },
    });

    return NextResponse.json({ success: true, request: mapBloodRequest(created) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/requests error:", error);
    return NextResponse.json({ error: "Failed to create blood request" }, { status: 500 });
  }
}
