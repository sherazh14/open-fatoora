import { NextRequest } from "next/server";
import { prisma } from "./db";
import { sha256Hex } from "./crypto";

export async function requireApiKey(req: NextRequest) {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const keyHash = sha256Hex(token);
  const row = await prisma.apiKey.findUnique({ where: { keyHash } });
  if (!row) return null;
  await prisma.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
  return row;
}
