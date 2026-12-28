"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function SettingsForm({
  environment,
  webhookUrl,
  keys,
}: {
  environment: string;
  webhookUrl: string;
  keys: { id: string; name: string; prefix: string; createdAt: string }[];
}) {
  const t = useTranslations("settings");
  const [env, setEnv] = useState(environment);
  const [hook, setHook] = useState(webhookUrl);
  const [plainKey, setPlainKey] = useState("");

  async function save() {
    await fetch("/api/settings", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ environment: env, webhookUrl: hook }),
    });
    location.reload();
  }

  async function createKey() {
    const res = await fetch("/api/settings/api-keys", { method: "POST" });
    const data = await res.json();
    setPlainKey(data.token);
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <Card className="max-w-lg space-y-3">
        <label className="block text-sm">
          {t("environment")}
          <select
            className="mt-1 h-10 w-full rounded-lg border px-3"
            value={env}
            onChange={(e) => setEnv(e.target.value)}
          >
            <option value="developer">developer (sandbox)</option>
            <option value="simulation">simulation</option>
            <option value="production">production</option>
          </select>
        </label>
        <label className="block text-sm">
          {t("webhook")}
          <Input value={hook} onChange={(e) => setHook(e.target.value)} />
        </label>
        <Button onClick={save}>{t("save")}</Button>
      </Card>
      <Card className="max-w-lg space-y-3">
        <h2 className="font-semibold">{t("apiKeys")}</h2>
        <Button variant="outline" onClick={createKey}>
          {t("createKey")}
        </Button>
        {plainKey ? (
          <p className="break-all rounded bg-zinc-100 p-2 text-xs">
            Copy now: <code>{plainKey}</code>
          </p>
        ) : null}
        <ul className="text-sm">
          {keys.map((k) => (
            <li key={k.id}>
              {k.name} · {k.prefix}… · {k.createdAt.slice(0, 10)}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
