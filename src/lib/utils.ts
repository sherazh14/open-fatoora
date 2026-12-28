import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function riyadhNow(): { issueDate: string; issueTime: string } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return {
    issueDate: `${g("year")}-${g("month")}-${g("day")}`,
    issueTime: `${g("hour")}:${g("minute")}:${g("second")}`,
  };
}

export function isValidVat(vat: string): boolean {
  return /^3\d{13}3$/.test(vat);
}
