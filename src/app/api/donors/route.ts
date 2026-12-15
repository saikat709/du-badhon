import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { mapDonor } from "@/lib/badhon-mappers";
import { sanitizeInputText, validateAndSanitizePhone } from "@/utils/security";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const name = sanitizeInputText(body.name, 100);
    const department = sanitizeInputText(body.department, 100);
    const sessionYear = sanitizeInputText(body.session || "2021-2022", 30);
    const bloodGroup = sanitizeInputText(body.bloodGroup, 10);
    const hallUnit =
      session.role === "ADMIN" && body.hallUnit
        ? sanitizeInputText(body.hallUnit, 80)
        : session.hallUnit;
    const phoneCheck = validateAndSanitizePhone(body.phone);

    if (!name || !department || !bloodGroup || !hallUnit || !phoneCheck.valid) {
      return NextResponse.json(
        { error: phoneCheck.error || "Missing required donor fields." },
        { status: 400 },
      );
    }

    const existing = await db.donor.findUnique({
      where: { phone: phoneCheck.sanitized },
    });
    if (existing) {
      return NextResponse.json(
        { error: "A donor with this phone number already exists." },
        { status: 409 },
      );
    }

    const created = await db.donor.create({
      data: {
        name,
        phone: phoneCheck.sanitized,
        bloodGroup,
        hallUnit,
        universityId: session.universityId || null,
        unitId: session.unitId || null,
        department,
        session: sessionYear,
        isAvailable: body.isAvailable !== false,
        lastDonationDate: body.lastDonationDate || null,
        totalDonations: 0,
      },
      include: { callLogs: true, activeLock: true },
    });

    return NextResponse.json({ success: true, donor: mapDonor(created) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/donors error:", error);
    return NextResponse.json({ error: "Failed to create donor" }, { status: 500 });
  }
}
