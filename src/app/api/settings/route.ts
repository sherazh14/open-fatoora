import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { randomBytes } from "node:crypto";

export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  await prisma.seller.update({
    where: { id: "default" },
    data: { environment: body.environment ?? "developer" },
  });
  const existing = await prisma.appSettings.findUnique({ where: { id: "default" } });
  await prisma.appSettings.update({
    where: { id: "default" },
    data: {
      webhookUrl: body.webhookUrl || null,
      webhookSecret: existing?.webhookSecret ?? randomBytes(24).toString("hex"),
    },
  });
  return NextResponse.json({ ok: true });
}
