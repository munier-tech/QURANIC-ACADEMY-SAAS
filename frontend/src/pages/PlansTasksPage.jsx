import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  CalendarDays,
  Pencil,
  Power,
  PowerOff,
  Trash2,
  ChevronRight,
  ListChecks,
  ArrowLeft,
  Search,
  CheckCircle2,
  Clock,
  CircleDot,
  AlertTriangle,
  Ban,
} from "lucide-react";
import toast from "react-hot-toast";
import useTasksStore from "../store/tasksStore";
import TasksLayout from "../components/tasks/TasksLayout";
import { PlanModal, TaskModal } from "../components/tasks/PlanTaskModals";
import {
  Button,
  ConfirmDialog,
  StatusBadge,
  TaskTable,
  formatDate,
  FIELD_CLS,
} from "../components/tasks/taskUi";
import { useTeacherLanguage } from "../context/TeacherLanguageContext";

const Metric = ({ icon: Icon, label, value, tone = "stone" }) => {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    sky: "bg-teal-50 text-teal-700 ring-teal-200",
    rose: "bg-rose-50 text-rose-700 ring-rose-200",
    stone: "bg-stone-100 text-stone-600 ring-stone-200",
  };
  return (
    <div
      className={`flex items-center gap-2 rounded-xl px-3 py-2 ring-1 ${tones[tone]}`}
    >
      <Icon className="h-4 w-4" />
      <div className="leading-tight">
        <p className="text-[11px] font-medium opacity-80">{label}</p>
        <p className="text-sm font-bold">{value}</p>
      </div>
    </div>
  );
};

const PlanCard = ({ plan, onOpen, onEdit, onToggle, onDelete, t }) => (
  <div className="flex flex-col rounded-2xl border border-stone-200 bg-white p-5 shadow-sm transition hover:shadow-md">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-lg font-bold text-stone-900">
            {plan.title}
          </h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${
              plan.isActive
                ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                : "bg-stone-100 text-stone-600 ring-stone-200"
            }`}
          >
            {plan.isActive ? t('active') : t('cancelled')}
          </span>
        </div>
        {plan.description && (
          <p className="mt-1 line-clamp-2 text-sm text-stone-500">
            {plan.description}
          </p>
        )}
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-stone-500">
          <CalendarDays className="h-3.5 w-3.5" />
          {formatDate(plan.startDate)} → {formatDate(plan.endDate)}
        </p>
      </div>
    </div>

    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
      <Metric
        icon={ListChecks}
        label={t('total')}
        value={plan.total ?? plan.taskCount ?? 0}
        tone="stone"
      />
      <Metric
        icon={CheckCircle2}
        label={t('completed')}
        value={plan.completed ?? 0}
        tone="emerald"
      />
      <Metric
        icon={Clock}
        label={t('pending')}
        value={plan.pending ?? 0}
        tone="sky"
      />
      <Metric
        icon={CircleDot}
        label={t('ongoing')}
        value={plan.ongoing ?? 0}
        tone="amber"
      />
      <Metric
        icon={AlertTriangle}
        label={t('overdue')}
        value={plan.overdue ?? 0}
        tone="rose"
      />
      <Metric
        icon={Ban}
        label={t('cancelled')}
        value={plan.cancelled ?? 0}
        tone="stone"
      />
    </div>

    <div className="mt-4">
      <div className="mb-1 flex items-center justify-between text-xs font-semibold text-stone-500">
        <span>{t('progress')}</span>
        <span>{plan.progress ?? 0}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-stone-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
          style={{ width: `${plan.progress ?? 0}%` }}
        />
      </div>
    </div>

    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
      <Button
        variant="primary"
        className="!px-3 !py-2 !text-xs"
        onClick={() => onOpen(plan)}
      >
        <ChevronRight className="h-4 w-4" /> {t('viewTasks')}
      </Button>
      <Button
        variant="subtle"
        className="!px-3 !py-2 !text-xs"
        onClick={() => onEdit(plan)}
      >
        <Pencil className="h-4 w-4" /> {t('edit')}
      </Button>
      <Button
        variant="subtle"
        className="!px-3 !py-2 !text-xs"
        onClick={() => onToggle(plan)}
      >
        {plan.isActive ? (
          <PowerOff className="h-4 w-4" />
        ) : (
          <Power className="h-4 w-4" />
        )}
        {plan.isActive ? t('deactivate') : t('activate')}
      </Button>
      <Button
        variant="subtle"
        className="!ml-auto !px-3 !py-2 !text-xs !text-rose-600 hover:!bg-rose-50"
        onClick={() => onDelete(plan)}
      >
        <Trash2 className="h-4 w-4" /> {t('delete')}
      </Button>
    </div>
  </div>
);

export default function PlansTasksPage() {
  const { t, language } = useTeacherLanguage();
  const {
    plans,
    loadingPlans,
    fetchPlans,
    createPlan,
    updatePlan,
    togglePlanActive,
    deletePlan,
    tasks,
    loadingTasks,
    fetchTasks,
    createTask,
    updateTask,
    updateTaskStatus,
    deleteTask,
  } = useTasksStore();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [planModal, setPlanModal] = useState({ open: false, plan: null });
  const [taskModal, setTaskModal] = useState({
    open: false,
    task: null,
    plan: null,
  });
  const [deletePlanTarget, setDeletePlanTarget] = useState(null);
  const [deleteTaskTarget, setDeleteTaskTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [openPlan, setOpenPlan] = useState(null);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  useEffect(() => {
    if (!openPlan) return;
    fetchTasks({ planId: openPlan._id });
  }, [openPlan, fetchTasks]);

  const filteredPlans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plans.filter((p) => {
      if (!q) return true;
      return `${p.title} ${p.description || ""}`.toLowerCase().includes(q);
    });
  }, [plans, search]);

  const visibleTasks = useMemo(() => {
    if (statusFilter === "all") return tasks;
    if (statusFilter === "daahay")
      return tasks.filter((t) => t.effectiveStatus === "daahay");
    return tasks.filter((t) => t.status === statusFilter);
  }, [tasks, statusFilter]);

  const handlePlanSubmit = async (payload) => {
    setBusy(true);
    const result = planModal.plan
      ? await updatePlan(planModal.plan._id, payload)
      : await createPlan(payload);
    setBusy(false);
    if (result.success) {
      toast.success(
        planModal.plan
          ? t('planUpdated')
          : t('planCreated'),
      );
      setPlanModal({ open: false, plan: null });
      if (openPlan) {
        setOpenPlan((prev) =>
          prev && prev._id === (planModal.plan?._id || result.plan?._id)
            ? result.plan
            : prev,
        );
      }
    } else {
      toast.error(result.message || t('errorOccurred'));
    }
  };

  const handleToggle = async (plan) => {
    const result = await togglePlanActive(plan._id);
    if (result.success)
      toast.success(
        result.plan.isActive
          ? t('planActive')
          : t('planCancelled'),
      );
    else toast.error(result.message);
  };

  const handleDeletePlan = async (force = false) => {
    if (!deletePlanTarget) return;
    setBusy(true);
    const result = await deletePlan(deletePlanTarget._id, force);
    setBusy(false);
    if (result.success) {
      toast.success(t('planDeleted'));
      setOpenPlan(null);
      setDeletePlanTarget(null);
      fetchPlans();
    } else {
      toast.error(result.message);
      if (result.status === 409)
        setDeletePlanTarget((prev) => ({ ...prev, conflict: true }));
    }
  };

  const handleTaskSubmit = async (payload) => {
    if (!taskModal.plan) return;
    setBusy(true);
    const result = taskModal.task
      ? await updateTask(taskModal.task._id, payload)
      : await createTask(taskModal.plan._id, payload);
    setBusy(false);
    if (result.success) {
      toast.success(
        taskModal.task
          ? t('taskUpdated')
          : t('taskCreated'),
      );
      setTaskModal({ open: false, task: null, plan: null });
    } else {
      toast.error(result.message || t('errorOccurred'));
    }
  };

  const handleStatus = async (task, status) => {
    const result = await updateTaskStatus(task._id, status);
    if (result.success) toast.success(t('taskStatusUpdated'));
    else toast.error(result.message);
  };

  const handleDeleteTask = async () => {
    if (!deleteTaskTarget) return;
    setBusy(true);
    const result = await deleteTask(deleteTaskTarget._id);
    setBusy(false);
    if (result.success) {
      toast.success(t('taskDeleted'));
      setDeleteTaskTarget(null);
    } else {
      toast.error(result.message);
    }
  };

  /* ----------------------------- plan detail view ----------------------------- */
  if (openPlan) {
    return (
      <TasksLayout
        title={openPlan.title}
        subtitle={openPlan.description || t('noPlanDescription')}
        actions={
          <>
            <Button
              variant="ghost"
              className="!border-white/30 !text-white hover:!bg-white/10"
              onClick={() => setOpenPlan(null)}
            >
              <ArrowLeft className="h-4 w-4" /> {t('back')}
            </Button>
            <Button
              variant="primary"
              className="!bg-amber-300 !text-emerald-950 !shadow-amber-900/30"
              onClick={() =>
                setTaskModal({ open: true, task: null, plan: openPlan })
              }
            >
              <Plus className="h-4 w-4" /> {t('addTask')}
            </Button>
          </>
        }
      >
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <Metric icon={ListChecks} label={t('total')} value={tasks.length} />
          <Metric
            icon={CheckCircle2}
            label={t('completed')}
            value={tasks.filter((t) => t.status === "dhamaaday").length}
            tone="emerald"
          />
          <Metric
            icon={Clock}
            label={t('pending')}
            value={
              tasks.filter(
                (t) => t.status === "sugaya" && t.effectiveStatus !== "daahay",
              ).length
            }
            tone="sky"
          />
          <Metric
            icon={CircleDot}
            label={t('ongoing')}
            value={
              tasks.filter(
                (t) => t.status === "socda" && t.effectiveStatus !== "daahay",
              ).length
            }
            tone="amber"
          />
          <Metric
            icon={AlertTriangle}
            label={t('overdue')}
            value={tasks.filter((t) => t.effectiveStatus === "daahay").length}
            tone="rose"
          />
          <Metric
            icon={Ban}
            label={t('cancelled')}
            value={tasks.filter((t) => t.status === "la-joojiyey").length}
            tone="stone"
          />
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`${FIELD_CLS} !w-auto`}
          >
            <option value="all">{t('allStatuses')}</option>
            <option value="sugaya">{t('pending')}</option>
            <option value="socda">{t('ongoing')}</option>
            <option value="dhamaaday">{t('completed')}</option>
            <option value="la-joojiyey">{t('cancelled')}</option>
            <option value="daahay">{t('overdue')}</option>
          </select>
          <span className="text-xs font-medium text-stone-500">
            {visibleTasks.length} {t('tasksCount')}
          </span>
        </div>

        <TaskTable
          tasks={visibleTasks}
          loading={loadingTasks}
          onStatusChange={handleStatus}
          onEdit={(task) => setTaskModal({ open: true, task, plan: openPlan })}
          onDelete={(task) => setDeleteTaskTarget(task)}
          showOverdueDays
          emptyMessage={t('noTasksInPlan')}
        />

        <PlanModal
          open={planModal.open}
          plan={planModal.plan}
          loading={busy}
          onClose={() => setPlanModal({ open: false, plan: null })}
          onSubmit={handlePlanSubmit}
        />
        <TaskModal
          open={taskModal.open}
          task={taskModal.task}
          plan={taskModal.plan}
          loading={busy}
          onClose={() => setTaskModal({ open: false, task: null, plan: null })}
          onSubmit={handleTaskSubmit}
        />
        <ConfirmDialog
          open={Boolean(deleteTaskTarget)}
          title={t('deleteTaskConfirm')}
          message={t('taskDeleteConfirmMessage').replace('{task}', deleteTaskTarget?.title || '')}
          onCancel={() => setDeleteTaskTarget(null)}
          onConfirm={handleDeleteTask}
          loading={busy}
        />
      </TasksLayout>
    );
  }

  /* ----------------------------- plans list view ----------------------------- */
  return (
    <TasksLayout
      title={t('plansAndTasks')}
      subtitle={t('tasksAndPlansDesc')}
      actions={
        <Button
          variant="primary"
          className="!bg-amber-300 !text-emerald-950 !shadow-amber-900/30"
          onClick={() => setPlanModal({ open: true, plan: null })}
        >
          <Plus className="h-4 w-4" /> {t('createNewPlan')}
        </Button>
      }
    >
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlans')}
            className={`${FIELD_CLS} pl-9`}
            aria-label={t('searchPlans')}
          />
        </div>
        <Button variant="subtle" onClick={() => fetchPlans()}>
          {t('refresh')}
        </Button>
      </div>

      {loadingPlans && !plans.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-2xl bg-stone-100"
            />
          ))}
        </div>
      ) : filteredPlans.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredPlans.map((plan) => (
            <PlanCard
              key={plan._id}
              plan={plan}
              onOpen={setOpenPlan}
              onEdit={(p) => setPlanModal({ open: true, plan: p })}
              onToggle={handleToggle}
              onDelete={(p) => setDeletePlanTarget({ ...p, conflict: false })}
              t={t}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
          <ListChecks className="mx-auto mb-3 h-10 w-10 text-stone-300" />
          <p className="text-sm font-semibold text-stone-700">
            {t('noPlansFound')}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            {t('createPlanPrompt')}
          </p>
        </div>
      )}

      <PlanModal
        open={planModal.open}
        plan={planModal.plan}
        loading={busy}
        onClose={() => setPlanModal({ open: false, plan: null })}
        onSubmit={handlePlanSubmit}
      />
      <ConfirmDialog
        open={Boolean(deletePlanTarget)}
        title={t('deletePlanConfirm')}
        message={
          deletePlanTarget?.conflict
            ? t('planConflictMessage').replace('{message}', deletePlanTarget.message || '')
            : t('planDeleteConfirmMessage').replace('{title}', deletePlanTarget?.title || '')
        }
        confirmLabel={
          deletePlanTarget?.conflict ? t('forceDelete') : t('delete')
        }
        onCancel={() => setDeletePlanTarget(null)}
        onConfirm={() => handleDeletePlan(Boolean(deletePlanTarget?.conflict))}
        loading={busy}
      />
    </TasksLayout>
  );
}
