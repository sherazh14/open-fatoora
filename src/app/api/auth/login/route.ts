import { NextRequest, NextResponse } from "next/server";
import { loginWithPassword } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const { password } = (await req.json()) as { password?: string };
  const ok = await loginWithPassword(password ?? "");
  if (!ok) return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  return NextResponse.json({ ok: true });
}
