import { cn } from "@/lib/utils/format";

export type BadgeTone = "neutral" | "emerald" | "amber" | "red" | "navy" | "sky";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-800 border-red-200",
  navy: "bg-slate-900 text-white border-slate-900",
  sky: "bg-sky-50 text-sky-800 border-sky-200",
};

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        TONE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case "matched":
    case "resolved":
    case "active":
    case "approved":
    case "connected":
    case "retain_successful":
    case "recall_successful":
    case "completed":
      return "emerald";
    case "under_review":
    case "in_review":
    case "pending_review":
    case "pending":
    case "medium":
    case "high":
    case "ocr_required":
    case "unconfigured":
    case "no_relevant_memories":
      return "amber";
    case "exception_open":
    case "open":
    case "critical":
    case "rejected":
    case "failed":
    case "authentication_failed":
    case "bank_unavailable":
    case "operation_failed":
    case "suspended":
      return "red";
    default:
      return "neutral";
  }
}
