import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { completeOnboarding, generateCsrForSeller } from "@/lib/zatca";

export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { step, otp } = (await req.json()) as { step?: string; otp?: string };
  try {
    if (step === "csr") {
      const csr = await generateCsrForSeller();
      return NextResponse.json({ ok: true, csrPem: csr.csrPem });
    }
    const result = await completeOnboarding(otp ?? "123456");
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
  }
}
