/**
 * The calendar's clock reads: the current month, today's day of the month, and that day clamped
 * to the 28th. Null until after mount, so prerendered HTML never carries the build machine's day
 * (PLAN.md).
 */
import { useEffect, useState } from "react";
import { baselineDate, calendarDayInIndia, monthOf, type MonthKey } from "./calendar";

export type Today = { month: MonthKey; day: number; baseline: number };

export function useToday(): Today | null {
  const [today, setToday] = useState<Today | null>(null);
  useEffect(() => {
    const now = new Date();
    setToday({ month: monthOf(now), day: calendarDayInIndia(now), baseline: baselineDate(now) });
  }, []);
  return today;
}
