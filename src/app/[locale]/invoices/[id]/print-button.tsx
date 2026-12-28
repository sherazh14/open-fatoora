"use client";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={() => window.print()}>
      {label}
    </button>
  );
}
