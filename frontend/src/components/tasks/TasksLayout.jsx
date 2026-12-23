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

/*
 * ONE sidebar module ("Tasks") — every plan/task view lives under these routes.
 * There is intentionally no separate Plans / Ongoing / Pending … sidebar module.
 */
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
    <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-5 lg:px-8">
      <div className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-5 py-6 shadow-xl ring-1 ring-amber-300/20 sm:px-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-amber-200 ring-1 ring-white/15">
              <ClipboardList className="h-3.5 w-3.5" />
              Tasks
            </p>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 max-w-2xl text-sm text-emerald-100">
                {subtitle}
              </p>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>

        <nav
          className="relative mt-5 flex gap-1.5 overflow-x-auto pb-1"
          aria-label="Tasks navigation"
        >
          {TASKS_TABS.map(({ to, labelKey, Icon }) => {
            const active = location.pathname === to;
            return (
              <NavLink
                key={to}
                to={to}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-amber-300 text-emerald-950 shadow-lg shadow-amber-900/30"
                    : "bg-white/10 text-emerald-50 hover:bg-white/20"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(labelKey)}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-4">{children}</div>
    </div>
  );
}
