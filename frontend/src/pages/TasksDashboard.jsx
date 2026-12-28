import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  CircleDot,
  Ban,
  Clock,
  AlertTriangle,
  ListChecks,
  Plus,
  TrendingUp,
  Search,
} from "lucide-react";
import toast from "react-hot-toast";
import useTasksStore from "../store/tasksStore";
import TasksLayout from "../components/tasks/TasksLayout";
import { TaskModal } from "../components/tasks/PlanTaskModals";
import {
  Button,
  ConfirmDialog,
  FIELD_CLS,
  TaskTable,
} from "../components/tasks/taskUi";
import { useTeacherLanguage } from "../context/TeacherLanguageContext";

/* Each stat card keeps its own eye-catching color */
const CARDS = [
  {
    key: "dhamaaday",
    labelKey: "completed",
    Icon: CheckCircle2,
    to: "/tasks/completed",
    tone: "from-emerald-500 to-teal-600 shadow-emerald-500/30",
  },
  {
    key: "socda",
    labelKey: "ongoing",
    Icon: CircleDot,
    to: "/tasks/ongoing",
    tone: "from-amber-400 to-orange-500 shadow-amber-500/30",
  },
  {
    key: "la-joojiyey",
    labelKey: "cancelled",
    Icon: Ban,
    to: "/tasks/cancelled",
    tone: "from-slate-400 to-slate-600 shadow-slate-500/30",
  },
  {
    key: "total",
    labelKey: "total",
    Icon: ListChecks,
    to: "/tasks/plans",
    tone: "from-violet-500 to-purple-700 shadow-violet-500/30",
  },
  {
    key: "sugaya",
    labelKey: "pending",
    Icon: Clock,
    to: "/tasks/pending",
    tone: "from-sky-500 to-blue-700 shadow-sky-500/30",
  },
  {
    key: "daahay",
    labelKey: "overdue",
    Icon: AlertTriangle,
    to: "/tasks/overdue",
    tone: "from-rose-500 to-pink-600 shadow-rose-500/30",
  },
];

export default function TasksDashboard() {
  const { t } = useTeacherLanguage();
  const navigate = useNavigate();
  const {
    plans,
    tasks,
    stats,
    loadingTasks,
    fetchPlans,
    fetchStats,
    fetchTasks,
    updateTaskStatus,
    updateTask,
    deleteTask,
  } = useTasksStore();

  const [search, setSearch] = useState("");
  const [planFilter, setPlanFilter] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchPlans();
    fetchStats();
    fetchTasks({});
  }, [fetchPlans, fetchStats, fetchTasks]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (planFilter && String(t.plan?._id || t.plan) !== planFilter)
        return false;
      if (!q) return true;
      return `${t.title} ${t.description || ""} ${t.plan?.title || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [tasks, search, planFilter]);

  const value = (key) => stats?.[key] ?? 0;

  const handleStatus = async (task, status) => {
    const result = await updateTaskStatus(task._id, status);
    if (result.success) toast.success(t('taskStatusUpdated'));
    else toast.error(result.message);
  };

  const handleEditSubmit = async (payload) => {
    setBusy(true);
    const result = await updateTask(editing._id, payload);
    setBusy(false);
    if (result.success) {
      toast.success(t('taskUpdated'));
      setEditing(null);
    } else toast.error(result.message);
  };

  const handleDelete = async () => {
    setBusy(true);
    const result = await deleteTask(deleting._id);
    setBusy(false);
    if (result.success) {
      toast.success(t('taskDeleted'));
      setDeleting(null);
    } else toast.error(result.message);
  };

  return (
    <TasksLayout
      title={t('dashboardTasks')}
      subtitle={t('tasksAndPlansDesc')}
      actions={
        <Button
          variant="primary"
          className="!bg-[#6D4AA8] !text-white !shadow-[#6D4AA8]/30 hover:!bg-[#5A3C8E] !text-base !px-5 !py-3"
          onClick={() => navigate("/tasks/plans")}
        >
          <Plus className="h-5 w-5" /> {t('plansAndTasks')}
        </Button>
      }
    >
      {/* Stat cards — each card keeps its own color, larger text */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {CARDS.map(({ key, labelKey, Icon, to, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => navigate(to)}
            className="group relative overflow-hidden rounded-2xl border border-[#E9E4F2] bg-white p-5 text-left transition hover:-translate-y-0.5 hover:border-[#6D4AA8]/40 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6D4AA8]"
          >
            <span
              className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg ${tone}`}
            >
              <Icon className="h-6 w-6" />
            </span>
            <p className="text-sm font-medium text-[#6E6782]">{t(labelKey)}</p>
            <p className="mt-1 text-3xl font-bold text-[#1F1B2E]">{value(key)}</p>
            <TrendingUp className="absolute right-4 top-4 h-5 w-5 text-[#E9E4F2] transition group-hover:text-[#6D4AA8]" />
          </button>
        ))}
      </div>

      {/* Search + filter bar */}
      <div className="mt-6 rounded-2xl border border-[#E9E4F2] bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6D4AA8]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchTasks')}
              className={`${FIELD_CLS} min-h-[52px] pl-12 text-base`}
              aria-label={t('searchTasks')}
            />
          </div>
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className={`${FIELD_CLS} min-h-[52px] text-base sm:w-64`}
            aria-label={t('selectPlan')}
          >
            <option value="">{t('allPlans')}</option>
            {plans.map((p) => (
              <option key={p._id} value={p._id}>
                {p.title}
              </option>
            ))}
          </select>
          <Button
            variant="subtle"
            className="min-h-[52px] text-base"
            onClick={() => {
              fetchTasks({});
              fetchStats();
              fetchPlans();
            }}
          >
            {t('refresh')}
          </Button>
        </div>
      </div>

      {/* Task table */}
      <div className="mt-6">
        <h2 className="mb-3 text-base font-bold uppercase tracking-wide text-[#6E6782] sm:text-lg">
          {t('tasksAndPlans')}
        </h2>
        <TaskTable
          tasks={filtered}
          loading={loadingTasks}
          onStatusChange={handleStatus}
          onEdit={setEditing}
          onDelete={setDeleting}
          showProgress
          showOverdueDays
          emptyMessage={t('noTasks')}
        />
      </div>

      <TaskModal
        open={Boolean(editing)}
        task={editing}
        plan={editing?.plan}
        loading={busy}
        onClose={() => setEditing(null)}
        onSubmit={handleEditSubmit}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title={t('deleteTaskConfirm')}
        message={t('taskDeleteConfirmMessage').replace('{task}', deleting?.title || '')}
        onCancel={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={busy}
      />
    </TasksLayout>
  );
}