import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { randomBytes } from "node:crypto";
import { sha256Hex } from "@/lib/crypto";

export async function POST() {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const token = `ofk_${randomBytes(24).toString("hex")}`;
  await prisma.apiKey.create({
    data: {
      name: "REST key",
      keyHash: sha256Hex(token),
      prefix: token.slice(0, 8),
    },
  });
  return NextResponse.json({ token });
}
