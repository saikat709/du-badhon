import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAdminSession } from "@/lib/auth";
import { getHostContext } from "@/lib/tenant";
import { sanitizeInputText } from "@/utils/security";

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
  const units = await db.unit.findMany({
    where: universityId ? { universityId } : undefined,
    include: {
      university: { select: { id: true, name: true, shortName: true, slug: true } },
      _count: { select: { users: true, donors: true, bloodRequests: true } },
    },
    orderBy: [{ universityId: "asc" }, { name: "asc" }],
  });

  return NextResponse.json({ units });
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const universityId = sanitizeInputText(body.universityId, 80);
    const name = sanitizeInputText(body.name, 120);
    const shortName = sanitizeInputText(body.shortName || name, 40);

    if (!universityId || !name) {
      return NextResponse.json(
        { error: "universityId and unit name are required." },
        { status: 400 },
      );
    }

    const unit = await db.unit.create({
      data: {
        universityId,
        name,
        shortName,
        isActive: true,
      },
      include: {
        university: { select: { id: true, name: true, shortName: true, slug: true } },
      },
    });

    return NextResponse.json({ success: true, unit }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/units error:", error);
    return NextResponse.json({ error: "Failed to create unit (may already exist)" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const id = sanitizeInputText(body.id, 80);
    if (!id) return NextResponse.json({ error: "Unit id is required" }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (body.name) data.name = sanitizeInputText(body.name, 120);
    if (body.shortName) data.shortName = sanitizeInputText(body.shortName, 40);
    if (body.universityId) data.universityId = sanitizeInputText(body.universityId, 80);
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;

    const unit = await db.unit.update({ where: { id }, data });
    return NextResponse.json({ success: true, unit });
  } catch (error) {
    console.error("PATCH /api/admin/units error:", error);
    return NextResponse.json({ error: "Failed to update unit" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const id = sanitizeInputText(req.nextUrl.searchParams.get("id") || "", 80);
    if (!id) return NextResponse.json({ error: "Unit id is required" }, { status: 400 });

    await db.unit.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/units error:", error);
    return NextResponse.json({ error: "Failed to delete unit" }, { status: 500 });
  }
}
