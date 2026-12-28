import { cn } from "@/lib/utils";

export function Badge({
  children,
  tone = "zinc",
}: {
  children: React.ReactNode;
  tone?: "zinc" | "green" | "red" | "amber";
}) {
  const map = {
    zinc: "bg-zinc-100 text-zinc-800",
    green: "bg-emerald-100 text-emerald-900",
    red: "bg-red-100 text-red-800",
    amber: "bg-amber-100 text-amber-900",
  };
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium", map[tone])}>{children}</span>
  );
}
