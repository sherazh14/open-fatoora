import { getSession } from "@/lib/auth";
import { redirect } from "@/i18n/navigation";
import { prisma } from "@/lib/db";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!(await getSession())) redirect({ href: "/login", locale });
  const [seller, egs] = await Promise.all([
    prisma.seller.findUnique({ where: { id: "default" } }),
    prisma.egsUnit.findUnique({ where: { id: "default" } }),
  ]);
  return (
    <OnboardingForm
      seller={seller}
      onboarded={Boolean(egs?.onboardedAt)}
      hasCsr={Boolean(egs?.csrPem)}
      dryRun={process.env.ZATCA_DRY_RUN === "1" || process.env.ZATCA_DRY_RUN === "true"}
    />
  );
}
