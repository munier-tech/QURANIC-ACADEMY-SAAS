import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import toast from "react-hot-toast";
import useTasksStore from "../store/tasksStore";
import TasksLayout from "../components/tasks/TasksLayout";
import { TaskModal } from "../components/tasks/PlanTaskModals";
import {
  ConfirmDialog,
  FilterBar,
  TaskTable,
} from "../components/tasks/taskUi";
import { useTeacherLanguage } from "../context/TeacherLanguageContext";

export const VIEW_CONFIG = {
  "/tasks/ongoing": {
    view: "ongoing",
    titleKey: "ongoingTasks",
    subtitleKey: "ongoingTasksSubtitle",
    showOverdueDays: false,
    emptyKey: "noTasks",
  },
  "/tasks/pending": {
    view: "pending",
    titleKey: "pendingTasks",
    subtitleKey: "pendingTasksSubtitle",
    showOverdueDays: false,
    emptyKey: "noTasks",
  },
  "/tasks/completed": {
    view: "completed",
    titleKey: "completedTasks",
    subtitleKey: "completedTasksSubtitle",
    showOverdueDays: false,
    showCompletedAt: true,
    emptyKey: "noTasks",
  },
  "/tasks/cancelled": {
    view: "cancelled",
    titleKey: "cancelledTasks",
    subtitleKey: "cancelledTasksSubtitle",
    showOverdueDays: false,
    showCancelledAt: true,
    emptyKey: "noTasks",
  },
  "/tasks/overdue": {
    view: "overdue",
    titleKey: "overdueTasks",
    subtitleKey: "overdueTasksSubtitle",
    showOverdueDays: true,
    emptyKey: "noTasks",
  },
};

export default function FilteredTaskPage() {
  const { t } = useTeacherLanguage();
  const location = useLocation();
  const config =
    VIEW_CONFIG[location.pathname] || VIEW_CONFIG["/tasks/ongoing"];

  const {
    plans,
    tasks,
    loadingTasks,
    fetchPlans,
    fetchTasks,
    updateTask,
    updateTaskStatus,
    deleteTask,
  } = useTasksStore();

  const [filters, setFilters] = useState({
    search: "",
    planId: "",
    from: "",
    to: "",
  });
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTasks({
        view: config.view,
        search: filters.search || undefined,
        planId: filters.planId || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [config.view, filters, fetchTasks]);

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

  const decorated = tasks.map((task) => ({
    ...task,
    completedAt: task.completedAt,
    cancelledAt: task.cancelledAt,
  }));

  const title = t(config.titleKey);
  const subtitle = t(config.subtitleKey);

  return (
    <TasksLayout
      title={title}
      subtitle={subtitle}
      actions={
        <span className="rounded-xl bg-white/10 px-4 py-2.5 text-base font-semibold text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
          {tasks.length} {t('taskCount')}
        </span>
      }
    >
      <FilterBar
        plans={plans}
        filters={filters}
        onChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
        onRefresh={() =>
          fetchTasks({
            view: config.view,
            search: filters.search || undefined,
            planId: filters.planId || undefined,
            from: filters.from || undefined,
            to: filters.to || undefined,
          })
        }
        refreshing={loadingTasks}
      />

      <div className="mt-5">
        <TaskTable
          tasks={decorated}
          loading={loadingTasks}
          onStatusChange={handleStatus}
          onEdit={setEditing}
          onDelete={setDeleting}
          showOverdueDays={config.showOverdueDays}
          emptyMessage={t(config.emptyKey)}
        />
      </div>

      {/* Completion / cancellation metadata for the closed views */}
      {(config.showCompletedAt || config.showCancelledAt) &&
        tasks.length > 0 && (
          <div className="mt-5 rounded-2xl border border-[#E9E4F2] bg-white p-5">
            <h3 className="mb-3 text-lg font-bold text-[#1F1B2E]">
              {config.showCompletedAt ? t('completionDate') : t('cancellationInfo')}
            </h3>
            <ul className="divide-y divide-[#E9E4F2]">
              {decorated.map((task) => (
                <li
                  key={task._id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-base"
                >
                  <span className="font-semibold text-[#1F1B2E]">
                    {task.title}
                  </span>
                  <span className="text-sm text-[#6E6782]">
                    {config.showCompletedAt
                      ? task.completedAt
                        ? new Date(task.completedAt).toLocaleString("en-GB")
                        : "—"
                      : task.cancelledAt
                        ? new Date(task.cancelledAt).toLocaleString("en-GB")
                        : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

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