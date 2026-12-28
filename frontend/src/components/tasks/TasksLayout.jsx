import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  ClipboardList,
  CircleDot,
  Clock,
  CheckCircle2,
  Ban,
  AlertTriangle,
} from "lucide-react";
import { useTeacherLanguage } from "../../context/TeacherLanguageContext";

export const TASKS_TABS = [
  { to: "/tasks/plans", labelKey: "plansAndTasks", Icon: ClipboardList },
  { to: "/tasks/dashboard", labelKey: "dashboardTasks", Icon: LayoutDashboard },
  { to: "/tasks/ongoing", labelKey: "ongoingTasks", Icon: CircleDot },
  { to: "/tasks/pending", labelKey: "pendingTasks", Icon: Clock },
  { to: "/tasks/completed", labelKey: "completedTasks", Icon: CheckCircle2 },
  { to: "/tasks/cancelled", labelKey: "cancelledTasks", Icon: Ban },
  { to: "/tasks/overdue", labelKey: "overdueTasks", Icon: AlertTriangle },
];

export default function TasksLayout({ children, title, subtitle, actions }) {
  const { t } = useTeacherLanguage();
  const location = useLocation();

  return (
    /* Full-bleed: no max-width, no side padding */
    <div className="w-full">
      {/* Header: clean white card, purple accents, no gradient, no side margin */}
      <div className="border-b border-[#E9E4F2] bg-white px-5 py-6 sm:px-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#F3EFFA] px-3 py-1.5 text-sm font-semibold uppercase tracking-wider text-[#6D4AA8]">
              <ClipboardList className="h-4 w-4" />
              Tasks
            </p>
            <h1 className="text-3xl font-bold text-[#1F1B2E] sm:text-4xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-2 max-w-2xl text-base text-[#6E6782] sm:text-lg">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>

        <nav
          className="mt-6 flex gap-2 overflow-x-auto pb-1"
          aria-label="Tasks navigation"
        >
          {TASKS_TABS.map(({ to, labelKey, Icon }) => {
            const active = location.pathname === to;
            return (
              <NavLink
                key={to}
                to={to}
                className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-base font-semibold transition ${
                  active
                    ? "bg-[#6D4AA8] text-white shadow-md shadow-[#6D4AA8]/30"
                    : "bg-white text-[#1F1B2E] ring-1 ring-[#E9E4F2] hover:bg-[#F3EFFA] hover:text-[#6D4AA8]"
                }`}
              >
                <Icon className="h-5 w-5" />
                {t(labelKey)}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Full-bleed content area — no max-width, no side padding */}
      <div className="w-full">{children}</div>
    </div>
  );
}