import { logout } from "@/lib/auth";
import { NextResponse } from "next/server";

export async function POST() {
  await logout();
  return NextResponse.redirect(new URL("/ar/login", process.env.APP_URL ?? "http://localhost:3000"));
}
