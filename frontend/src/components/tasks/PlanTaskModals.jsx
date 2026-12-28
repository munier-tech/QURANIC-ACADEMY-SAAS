import React, { useEffect, useState } from 'react';
import { CalendarDays, ListChecks } from 'lucide-react';
import { Modal, Button, FIELD_CLS, toInputDate, STATUS_SELECT_OPTIONS } from './taskUi';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const emptyPlan = { title: '', description: '', startDate: '', endDate: '', isActive: true };

export function PlanModal({ open, onClose, onSubmit, plan, loading }) {
  const { t } = useTeacherLanguage();
  const [form, setForm] = useState(emptyPlan);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(plan
      ? {
          title: plan.title || '',
          description: plan.description || '',
          startDate: toInputDate(plan.startDate),
          endDate: toInputDate(plan.endDate),
          isActive: plan.isActive !== false,
        }
      : emptyPlan);
  }, [open, plan]);

  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.title.trim()) next.title = t('planNameRequired');
    if (!form.startDate) next.startDate = t('startDateRequired');
    if (!form.endDate) next.endDate = t('endDateRequired');
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      next.endDate = t('endDateBeforeStart');
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    onSubmit({
      title: form.title.trim(),
      description: form.description.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      isActive: form.isActive,
    });
  };

  if (!open) return null;

  return (
    <Modal
      title={plan ? t('editPlan') : t('createNewPlan')}
      subtitle={plan ? plan.title : t('planDescriptionSubtitle')}
      icon={CalendarDays}
      onClose={onClose}
      footer={(
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>{t('cancel')}</Button>
          <Button onClick={submit} disabled={loading}>{plan ? t('saveChanges') : t('createNewPlan')}</Button>
        </>
      )}
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-stone-700">{t('planName')} </span>
          <input value={form.title} onChange={(e) => set('title', e.target.value)} className={FIELD_CLS} maxLength={200} />
          {errors.title && <span className="mt-1 block text-xs font-medium text-rose-600">{errors.title}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-stone-700">{t('planDescription')}</span>
          <textarea value={form.description} onChange={(e) => set('description', e.target.value)} className={FIELD_CLS} rows={3} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-stone-700">{t('startDate')} *</span>
            <input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} className={FIELD_CLS} />
            {errors.startDate && <span className="mt-1 block text-xs font-medium text-rose-600">{errors.startDate}</span>}
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-stone-700">{t('endDate')} *</span>
            <input type="date" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} className={FIELD_CLS} />
            {errors.endDate && <span className="mt-1 block text-xs font-medium text-rose-600">{errors.endDate}</span>}
          </label>
        </div>
        <fieldset className="rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3">
          <legend className="px-1 text-sm font-semibold text-stone-700">{t('active')}</legend>
          <div className="flex gap-4 text-sm font-medium text-stone-700">
            <label className="flex items-center gap-2">
              <input type="radio" name="isActive" checked={form.isActive} onChange={() => set('isActive', true)} className="h-4 w-4 text-emerald-600" />
              {t('yes')}
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="isActive" checked={!form.isActive} onChange={() => set('isActive', false)} className="h-4 w-4 text-emerald-600" />
              {t('no')}
            </label>
          </div>
        </fieldset>
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}

const emptyTask = { title: '', description: '', startDate: '', dueDate: '', status: 'sugaya', assignedTo: '' };

export function TaskModal({ open, onClose, onSubmit, task, plan, loading }) {
  const { t } = useTeacherLanguage();
  const [form, setForm] = useState(emptyTask);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setForm(task
      ? {
          title: task.title || '',
          description: task.description || '',
          startDate: toInputDate(task.startDate),
          dueDate: toInputDate(task.dueDate),
          status: task.status || 'sugaya',
          assignedTo: task.assignedTo?._id || '',
        }
      : {
          ...emptyTask,
          startDate: toInputDate(new Date()),
          dueDate: toInputDate(new Date()),
          assignedTo: '',
        });
  }, [open, task]);

  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!form.title.trim()) next.title = t('taskNameRequired');
    if (!form.startDate) next.startDate = t('startDateRequired');
    if (!form.dueDate) next.dueDate = t('deadlineRequired');
    if (form.startDate && form.dueDate && form.dueDate < form.startDate) {
      next.dueDate = t('deadlineBeforeStart');
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    onSubmit({
      title: form.title.trim(),
      description: form.description.trim(),
      startDate: form.startDate,
      dueDate: form.dueDate,
      status: form.status,
      assignedTo: form.assignedTo || null,
    });
  };

  if (!open) return null;

  return (
    <Modal
      title={task ? t('editTask') : t('createNewTask')}
      subtitle={plan?.title ? `${t('plan')}: ${plan.title}` : undefined}
      icon={ListChecks}
      onClose={onClose}
      footer={(
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>{t('cancel')}</Button>
          <Button onClick={submit} disabled={loading}>{task ? t('saveChanges') : t('createNewTask')}</Button>
        </>
      )}
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-stone-700">{t('taskName')} </span>
          <input value={form.title} onChange={(e) => set('title', e.target.value)} className={FIELD_CLS} maxLength={300} />
          {errors.title && <span className="mt-1 block text-xs font-medium text-rose-600">{errors.title}</span>}
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-stone-700">{t('taskDescription')}</span>
          <textarea value={form.description} onChange={(e) => set('description', e.target.value)} className={FIELD_CLS} rows={3} />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-stone-700">{t('startDate')} *</span>
            <input type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} className={FIELD_CLS} />
            {errors.startDate && <span className="mt-1 block text-xs font-medium text-rose-600">{errors.startDate}</span>}
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold text-stone-700">{t('taskDeadline')} *</span>
            <input type="date" value={form.dueDate} onChange={(e) => set('dueDate', e.target.value)} className={FIELD_CLS} />
            {errors.dueDate && <span className="mt-1 block text-xs font-medium text-rose-600">{errors.dueDate}</span>}
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold text-stone-700">{t('statusLabel')}</span>
          <select value={form.status} onChange={(e) => set('status', e.target.value)} className={FIELD_CLS}>
            {[...STATUS_SELECT_OPTIONS].map((s) => {
              const keyMap = { sugaya: 'ongoing', socda: 'socda', dhamaaday: 'completed', 'la-joojiyey': 'cancelled' };
              return (
                <option key={s.value} value={s.value}>{t(keyMap[s.value] ?? s.value)}</option>
              );
            })}
          </select>
          <span className="mt-1 block text-xs text-stone-500">{t('daahayAutoNote')}</span>
        </label>
        <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
