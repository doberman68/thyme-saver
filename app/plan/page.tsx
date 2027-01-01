import type { Metadata } from "next";
import { WeekPlan } from "@/components/WeekPlan";

export const metadata: Metadata = { title: "Plan · Thyme Saver", robots: { index: false } };

export default function PlanPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-8">
      <WeekPlan />
    </main>
  );
}
