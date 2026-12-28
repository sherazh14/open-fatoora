import { getSession } from "@/lib/auth";
import { redirect } from "@/i18n/navigation";
import { prisma } from "@/lib/db";
import { PosClient } from "./pos-client";

export default async function PosPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!(await getSession())) redirect({ href: "/login", locale });
  const [products, customers, egs] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, orderBy: { sku: "asc" } }),
    prisma.customer.findMany({ orderBy: { nameEn: "asc" } }),
    prisma.egsUnit.findUnique({ where: { id: "default" } }),
  ]);
  return (
    <PosClient
      locale={locale}
      onboarded={Boolean(egs?.onboardedAt)}
      products={products}
      customers={customers.map((c) => ({
        id: c.id,
        nameAr: c.nameAr,
        nameEn: c.nameEn,
        vatNumber: c.vatNumber,
      }))}
    />
  );
}
