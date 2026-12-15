import { NextRequest, NextResponse } from "next/server";
import { setAdminSessionCookie, signAdminSession } from "@/lib/auth";
import { getHostContext } from "@/lib/tenant";

export async function POST(req: NextRequest) {
  const hostCtx = getHostContext(req.headers.get("host"));
  if (hostCtx.mode !== "admin") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const body = await req.json();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    const expectedUser = process.env.ADMIN_USERNAME || "admin";
    const expectedPass = process.env.ADMIN_PASSWORD || "admin";

    if (username !== expectedUser || password !== expectedPass) {
      return NextResponse.json(
        { error: "Invalid super-admin credentials." },
        { status: 401 },
      );
    }

    const token = await signAdminSession(username);
    await setAdminSessionCookie(token);

    return NextResponse.json({ success: true, username });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
