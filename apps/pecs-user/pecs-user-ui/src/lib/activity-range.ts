import { parseApiDate } from "@/lib/format";
import type { ActivityFeedItem } from "@/lib/types";

export type ActivityRange = "today" | "1w" | "1m" | "3m" | "6m" | "1y" | "all";

export const ACTIVITY_RANGE_OPTIONS: Array<{ label: string; value: ActivityRange }> = [
  { label: "Today", value: "today" },
  { label: "1 Week", value: "1w" },
  { label: "1 Month", value: "1m" },
  { label: "3 Months", value: "3m" },
  { label: "6 Months", value: "6m" },
  { label: "1 Year", value: "1y" },
  { label: "From The Beginning", value: "all" },
];

function getRangeStart(range: ActivityRange, now = new Date()) {
  if (range === "all") {
    return null;
  }

  if (range === "today") {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  const start = new Date(now);
  if (range === "1w") {
    start.setDate(start.getDate() - 7);
    return start;
  }
  if (range === "1m") {
    start.setMonth(start.getMonth() - 1);
    return start;
  }
  if (range === "3m") {
    start.setMonth(start.getMonth() - 3);
    return start;
  }
  if (range === "6m") {
    start.setMonth(start.getMonth() - 6);
    return start;
  }

  start.setFullYear(start.getFullYear() - 1);
  return start;
}

export function filterActivityByRange(items: ActivityFeedItem[], range: ActivityRange) {
  const start = getRangeStart(range);
  if (!start) {
    return items;
  }

  return items.filter((item) => {
    const parsedDate = parseApiDate(item.created_at);
    if (!parsedDate) {
      return false;
    }
    return parsedDate.getTime() >= start.getTime();
  });
}
