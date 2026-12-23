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

const CARDS = [
  {
    key: "dhamaaday",
    labelKey: "completed",
    Icon: CheckCircle2,
    to: "/tasks/completed",
    tone: "from-emerald-500 to-teal-600",
  },
  {
    key: "socda",
    labelKey: "ongoing",
    Icon: CircleDot,
    to: "/tasks/ongoing",
    tone: "from-amber-400 to-orange-500",
  },
  {
    key: "la-joojiyey",
    labelKey: "cancelled",
    Icon: Ban,
    to: "/tasks/cancelled",
    tone: "from-stone-400 to-stone-600",
  },
  {
    key: "total",
    labelKey: "total",
    Icon: ListChecks,
    to: "/tasks/plans",
    tone: "from-teal-500 to-emerald-600",
  },
  {
    key: "sugaya",
    labelKey: "pending",
    Icon: Clock,
    to: "/tasks/pending",
    tone: "from-emerald-500 to-emerald-600",
  },
  {
    key: "daahay",
    labelKey: "overdue",
    Icon: AlertTriangle,
    to: "/tasks/overdue",
    tone: "from-rose-500 to-red-600",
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
          className="!bg-amber-300 !text-emerald-950 !shadow-amber-900/30"
          onClick={() => navigate("/tasks/plans")}
        >
          <Plus className="h-4 w-4" /> {t('plansAndTasks')}
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {CARDS.map(({ key, labelKey, Icon, to, tone }) => (
          <button
            key={key}
            type="button"
            onClick={() => navigate(to)}
            className="group relative overflow-hidden rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-stone-200 transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <span
              className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg ${tone}`}
            >
              <Icon className="h-5 w-5" />
            </span>
            <p className="text-xs font-medium text-stone-500">{t(labelKey)}</p>
            <p className="text-2xl font-bold text-stone-900">{value(key)}</p>
            <TrendingUp className="absolute right-3 top-3 h-4 w-4 text-stone-200 transition group-hover:text-emerald-400" />
          </button>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-stone-200 bg-white p-3 shadow-sm">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchTasks')}
              className={`${FIELD_CLS} pl-9`}
              aria-label={t('searchTasks')}
            />
          </div>
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className={`${FIELD_CLS} sm:w-60`}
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

      <div className="mt-4">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-stone-500">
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
