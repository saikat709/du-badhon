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

  const universities = await db.university.findMany({
    include: {
      _count: { select: { units: true, users: true, donors: true, bloodRequests: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ universities });
}

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const name = sanitizeInputText(body.name, 120);
    const shortName = sanitizeInputText(body.shortName, 24);
    const slug = String(body.slug || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "");

    if (!name || !shortName || !slug) {
      return NextResponse.json(
        { error: "Name, shortName, and valid slug are required." },
        { status: 400 },
      );
    }

    if (slug === "admin" || slug === "www") {
      return NextResponse.json({ error: "Slug is reserved." }, { status: 400 });
    }

    const existing = await db.university.findUnique({ where: { slug } });
    if (existing) {
      return NextResponse.json({ error: "University slug already exists." }, { status: 409 });
    }

    const university = await db.university.create({
      data: { name, shortName, slug, isActive: true },
    });

    return NextResponse.json({ success: true, university }, { status: 201 });
  } catch (error) {
    console.error("POST /api/admin/universities error:", error);
    return NextResponse.json({ error: "Failed to create university" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const body = await req.json();
    const id = sanitizeInputText(body.id, 80);
    if (!id) return NextResponse.json({ error: "University id is required" }, { status: 400 });

    const data: Record<string, unknown> = {};
    if (body.name) data.name = sanitizeInputText(body.name, 120);
    if (body.shortName) data.shortName = sanitizeInputText(body.shortName, 24);
    if (body.slug) {
      const slug = String(body.slug).trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
      if (slug && slug !== "admin" && slug !== "www") data.slug = slug;
    }
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;

    const university = await db.university.update({ where: { id }, data });
    return NextResponse.json({ success: true, university });
  } catch (error) {
    console.error("PATCH /api/admin/universities error:", error);
    return NextResponse.json({ error: "Failed to update university" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  try {
    const id = sanitizeInputText(req.nextUrl.searchParams.get("id") || "", 80);
    if (!id) return NextResponse.json({ error: "University id is required" }, { status: 400 });

    await db.university.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/admin/universities error:", error);
    return NextResponse.json({ error: "Failed to delete university (ensure dependent records are cleared)" }, { status: 500 });
  }
}
