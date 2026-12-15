import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/auth";
import { getHostContext } from "@/lib/tenant";
import { sanitizeInputText, validateAndSanitizePhone } from "@/utils/security";

async function requireAdmin(req: NextRequest) {
  if (getHostContext(req.headers.get("host")).mode !== "admin") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const universityId = req.nextUrl.searchParams.get("universityId");
  const unitId = req.nextUrl.searchParams.get("unitId");

  const users = await db.user.findMany({
    where: {
      ...(universityId ? { universityId } : {}),
      ...(unitId ? { unitId } : {}),
    },
    select: {
      id: true,
      username: true,
      name: true,
      phone: true,
      email: true,
      studentId: true,
      department: true,
      hallUnit: true,
      universityId: true,
      unitId: true,
      role: true,
      isActive: true,
      createdAt: true,
      university: { select: { name: true, shortName: true, slug: true } },
      unit: { select: { id: true, name: true, shortName: true } },
    },
    orderBy: [{ createdAt: "desc" }],
  });

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const universityId = sanitizeInputText(body.universityId, 80);
    const unitId = sanitizeInputText(body.unitId, 80);
    const name = sanitizeInputText(body.name, 100);
    const username = sanitizeInputText(body.username, 50).toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    const password = String(body.password || "");
    const phoneCheck = validateAndSanitizePhone(body.phone);
    const studentId = sanitizeInputText(body.studentId || "Pending", 40);
    const department = sanitizeInputText(body.department || "General", 100);
    const role = sanitizeInputText(body.role || "PRESIDENT", 50);

    if (!universityId || !unitId || !name || !username || !password || !phoneCheck.valid) {
      return NextResponse.json(
        { error: phoneCheck.error || "University, unit, name, username, password, and valid phone are required." },
        { status: 400 },
      );
    }

    const unit = await db.unit.findFirst({
      where: { id: unitId, universityId },
    });
    if (!unit) {
      return NextResponse.json({ error: "Unit does not belong to selected university." }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.user.create({
      data: {
        username,
        passwordHash,
        name,
        phone: phoneCheck.sanitized,
        studentId,
        department,
        hallUnit: unit.name,
        universityId,
        unitId: unit.id,
        role,
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        name: true,
        phone: true,
        studentId: true,
        department: true,
        hallUnit: true,
        universityId: true,
        unitId: true,
        role: true,
        isActive: true,
      },
    });

    return NextResponse.json({ success: true, user }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to create user (username or phone may already exist)" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const id = sanitizeInputText(body.id, 80);
    if (!id) return NextResponse.json({ error: "User id is required" }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (body.name) data.name = sanitizeInputText(body.name, 100);
    if (body.username) {
      data.username = sanitizeInputText(body.username, 50).toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    }
    if (body.phone) {
      const phoneCheck = validateAndSanitizePhone(body.phone);
      if (!phoneCheck.valid) {
        return NextResponse.json({ error: phoneCheck.error || "Invalid phone" }, { status: 400 });
      }
      data.phone = phoneCheck.sanitized;
    }
    if (body.department !== undefined) data.department = sanitizeInputText(body.department, 100);
    if (body.role) data.role = sanitizeInputText(body.role, 50);
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (body.password && String(body.password).length >= 4) {
      data.passwordHash = await bcrypt.hash(String(body.password), 10);
    }
    if (body.unitId) {
      const unit = await db.unit.findUnique({ where: { id: String(body.unitId) } });
      if (unit) {
        data.unitId = unit.id;
        data.universityId = unit.universityId;
        data.hallUnit = unit.name;
      }
    }

    const user = await db.user.update({
      where: { id },
      data,
      select: {
        id: true,
        username: true,
        name: true,
        phone: true,
        hallUnit: true,
        universityId: true,
        unitId: true,
        role: true,
        isActive: true,
      },
    });

    return NextResponse.json({ success: true, user });
  } catch (error) {
    console.error("PATCH /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const id = sanitizeInputText(req.nextUrl.searchParams.get("id") || "", 80);
    if (!id) return NextResponse.json({ error: "User id is required" }, { status: 400 });

    await db.user.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/users error:", error);
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  }
}
