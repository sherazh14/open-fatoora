import { createHmac } from "node:crypto";
import { prisma } from "./db";

export async function dispatchWebhook(event: string, payload: unknown) {
  const settings = await prisma.appSettings.findUnique({ where: { id: "default" } });
  if (!settings?.webhookUrl || !settings.webhookSecret) return;
  const body = JSON.stringify({ event, payload, at: new Date().toISOString() });
  const signature = createHmac("sha256", settings.webhookSecret).update(body).digest("hex");
  try {
    await fetch(settings.webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-open-fatoora-signature": signature,
      },
      body,
    });
  } catch {
    await prisma.auditEvent.create({
      data: { action: "webhook.failed", detail: JSON.stringify({ event, url: settings.webhookUrl }) },
    });
  }
}
