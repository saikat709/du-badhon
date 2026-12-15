import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { mapVolunteer } from "@/lib/badhon-mappers";
import { sanitizeInputText, validateAndSanitizePhone } from "@/utils/security";

const EXECUTIVE_ROLES = new Set([
  "ADMIN",
  "PRESIDENT",
  "GENERAL_SECRETARY",
  "UNIT_COORDINATOR",
  "President",
  "General Secretary",
  "Vice President",
]);

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!EXECUTIVE_ROLES.has(session.role)) {
      return NextResponse.json({ error: "Executive permission required" }, { status: 403 });
    }

    const body = await req.json();
    const name = sanitizeInputText(body.name, 100);
    const phoneCheck = validateAndSanitizePhone(body.phone);
    const studentId = sanitizeInputText(body.studentId || "Pending", 40);
    const department = sanitizeInputText(body.department || "University of Dhaka", 100);
    // Unit presidents/executives always add members to their own unit by default; only ADMIN can specify another unit
    const hallUnit =
      session.role === "ADMIN" && body.hallUnit
        ? sanitizeInputText(body.hallUnit, 80)
        : session.hallUnit;
    const role = sanitizeInputText(body.role || "VOLUNTEER", 50);

    if (!name || !phoneCheck.valid) {
      return NextResponse.json(
        { error: phoneCheck.error || "Name and valid phone are required." },
        { status: 400 },
      );
    }

    const existing = await db.user.findUnique({ where: { phone: phoneCheck.sanitized } });
    if (existing) {
      return NextResponse.json(
        { error: "A member with this phone number already exists." },
        { status: 409 },
      );
    }

    const usernameBase = name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "member";
    const username = `${usernameBase}${phoneCheck.sanitized.slice(-4)}`;
    const passwordHash = await bcrypt.hash(phoneCheck.sanitized, 10);

    const created = await db.user.create({
      data: {
        username,
        passwordHash,
        name,
        phone: phoneCheck.sanitized,
        studentId,
        department,
        hallUnit,
        universityId: session.universityId || null,
        unitId: session.unitId || null,
        role,
        avatarBg: body.avatarBg || "#e11d48",
      },
    });

    return NextResponse.json({ success: true, volunteer: mapVolunteer(created) }, { status: 201 });
  } catch (error) {
    console.error("POST /api/volunteers error:", error);
    return NextResponse.json({ error: "Failed to add member" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!EXECUTIVE_ROLES.has(session.role)) {
      return NextResponse.json({ error: "Executive permission required" }, { status: 403 });
    }

    const body = await req.json();
    const volunteerId = sanitizeInputText(body.volunteerId, 80);
    const role = sanitizeInputText(body.role, 50);

    if (!volunteerId || !role) {
      return NextResponse.json({ error: "volunteerId and role are required." }, { status: 400 });
    }

    const target = await db.user.findUnique({ where: { id: volunteerId } });
    if (!target) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }
    if (
      session.role !== "ADMIN" &&
      (target.hallUnit !== session.hallUnit ||
        (session.universityId && target.universityId && target.universityId !== session.universityId))
    ) {
      return NextResponse.json({ error: "Cannot manage members outside your unit." }, { status: 403 });
    }

    const updated = await db.user.update({
      where: { id: volunteerId },
      data: { role },
    });

    return NextResponse.json({ success: true, volunteer: mapVolunteer(updated) });
  } catch (error) {
    console.error("PATCH /api/volunteers error:", error);
    return NextResponse.json({ error: "Failed to update role" }, { status: 500 });
  }
}
