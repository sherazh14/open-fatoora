import { getSession } from "@/lib/auth";
import { redirect } from "@/i18n/navigation";
import { prisma } from "@/lib/db";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!(await getSession())) redirect({ href: "/login", locale });
  const [seller, settings, keys] = await Promise.all([
    prisma.seller.findUnique({ where: { id: "default" } }),
    prisma.appSettings.findUnique({ where: { id: "default" } }),
    prisma.apiKey.findMany({ orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <SettingsForm
      environment={seller?.environment ?? "developer"}
      webhookUrl={settings?.webhookUrl ?? ""}
      keys={keys.map((k) => ({ id: k.id, name: k.name, prefix: k.prefix, createdAt: k.createdAt.toISOString() }))}
    />
  );
}
