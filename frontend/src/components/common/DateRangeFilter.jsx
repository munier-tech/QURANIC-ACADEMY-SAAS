import { useState } from 'react';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';

const pad = (value) => String(value).padStart(2, '0');

const formatDate = (date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const currentDate = () => formatDate(new Date());

const buildDateRange = (preset, anchorDate, startDate, endDate) => {
  if (preset === 'custom') {
    return { startDate, endDate };
  }

  const [year, month, day] = anchorDate.split('-').map(Number);
  const anchor = new Date(year, month - 1, day);
  let start;
  let end;

  if (preset === 'daily') {
    start = end = anchor;
  } else if (preset === 'weekly') {
    const weekday = (anchor.getDay() + 6) % 7;
    start = new Date(year, month - 1, day - weekday);
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  } else if (preset === 'monthly') {
    start = new Date(year, month - 1, 1);
    end = new Date(year, month, 0);
  } else if (preset === 'yearly') {
    start = new Date(year, 0, 1);
    end = new Date(year, 11, 31);
  } else {
    const months = Number(preset);
    start = new Date(year, month - months, 1);
    end = new Date(year, month, 0);
  }

  return { startDate: formatDate(start), endDate: formatDate(end) };
};

const PRESETS = [
  ['daily', 'daily', 'Daily'],
  ['weekly', 'weekly', 'Weekly'],
  ['monthly', 'monthly', 'Monthly'],
  ['3', 'threeMonths', '3 Months'],
  ['6', 'sixMonths', '6 Months'],
  ['9', 'nineMonths', '9 Months'],
  ['yearly', 'yearly', 'Yearly'],
  ['custom', 'customRange', 'Custom Date Range']
];

const DateRangeFilter = ({ onApply, disabled = false, title = 'Reporting period', languageAware = false }) => {
  const { t } = useTeacherLanguage();
  const today = currentDate();
  const [preset, setPreset] = useState('daily');
  const [anchorDate, setAnchorDate] = useState(today);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [error, setError] = useState('');
  const [appliedRange, setAppliedRange] = useState(null);

  const getRange = () =>
    buildDateRange(preset, anchorDate, startDate, endDate);

  const applyRange = (range) => {
    if (!range.startDate || !range.endDate) {
      setError(languageAware ? t('selectBothDates') : 'Select both a start date and an end date.');
      return;
    }

    if (preset !== 'custom' && !anchorDate) {
      setError(languageAware ? t('selectReferenceDate') : 'Select a reference date for this reporting period.');
      return;
    }

    if (range.endDate < range.startDate) {
      setError(languageAware ? t('invalidDateOrder') : 'End date cannot be earlier than start date.');
      return;
    }

    const [, labelKey, defaultLabel] = PRESETS.find(([value]) => value === preset) || [];
    const selectedPreset = languageAware ? t(labelKey) : defaultLabel;
    const nextRange = {
      ...range,
      preset,
      label: `${selectedPreset}: ${range.startDate} – ${range.endDate}`
    };

    setError('');
    setAppliedRange(nextRange);
    onApply(nextRange);
  };

  const reset = () => {
    const resetDate = currentDate();
    setPreset('daily');
    setAnchorDate(resetDate);
    setStartDate(resetDate);
    setEndDate(resetDate);
    setError('');
    const nextRange = {
      startDate: resetDate,
      endDate: resetDate,
      preset: 'daily',
      label: `${languageAware ? t('daily') : 'Daily'}: ${resetDate} – ${resetDate}`
    };
    setAppliedRange(nextRange);
    onApply(nextRange);
  };

  const previewRange = getRange();

  return (
    <section className="rounded-lg border border-gray-200 bg-gray-50 p-4">
      <h3 className="mb-3 text-base font-bold text-slate-950">{languageAware ? t('reportingPeriod') : title}</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-base font-semibold text-slate-900">
          {languageAware ? t('period') : 'Period'}
          <select
            value={preset}
            onChange={(event) => {
              setPreset(event.target.value);
              setError('');
            }}
            disabled={disabled}
            className="mt-1 block w-full rounded-md border-2 border-slate-400 bg-white px-3 py-3 text-base font-semibold text-slate-950 focus:border-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100"
          >
            {PRESETS.map(([value, labelKey, label]) => (
              <option key={value} value={value}>{languageAware ? t(labelKey) : label}</option>
            ))}
          </select>
        </label>

        {preset === 'custom' ? (
          <>
            <label className="text-base font-semibold text-slate-900">
              {languageAware ? t('startDate') : 'Start Date'}
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                disabled={disabled}
                className="mt-1 block w-full rounded-md border-2 border-slate-400 bg-white px-3 py-3 text-base font-semibold text-slate-950 focus:border-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100"
              />
            </label>
            <label className="text-base font-semibold text-slate-900">
              {languageAware ? t('endDate') : 'End Date'}
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.target.value)}
                disabled={disabled}
                className="mt-1 block w-full rounded-md border-2 border-slate-400 bg-white px-3 py-3 text-base font-semibold text-slate-950 focus:border-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-100"
              />
            </label>
          </>
        ) : (
          <>
            <label className="text-base font-semibold text-slate-900">
              {languageAware ? t('referenceDate') : 'Reference Date'}
              <input
                type="date"
                value={anchorDate}
                onChange={(event) => setAnchorDate(event.target.value)}
                disabled={disabled}
                className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2"
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              {languageAware ? t('startDate') : 'Start Date'}
              <input
                type="date"
                value={previewRange.startDate}
                readOnly
                disabled={disabled}
                aria-label="Calculated start date"
                className="mt-1 block w-full rounded-md border-2 border-slate-400 bg-slate-100 px-3 py-3 text-base font-semibold text-slate-950"
              />
            </label>
            <label className="text-base font-semibold text-slate-900">
              {languageAware ? t('endDate') : 'End Date'}
              <input
                type="date"
                value={previewRange.endDate}
                readOnly
                disabled={disabled}
                aria-label="Calculated end date"
                className="mt-1 block w-full rounded-md border-2 border-slate-400 bg-slate-100 px-3 py-3 text-base font-semibold text-slate-950"
              />
            </label>
          </>
        )}

        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => applyRange(getRange())}
            disabled={disabled}
            className="rounded-md bg-emerald-700 px-5 py-3 text-base font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {languageAware ? t('apply') : 'Apply'}
          </button>
          <button
            type="button"
            onClick={reset}
            disabled={disabled}
            className="rounded-md border-2 border-slate-400 bg-white px-5 py-3 text-base font-bold text-slate-900 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {languageAware ? t('reset') : 'Reset'}
          </button>
        </div>
      </div>

      <p className="mt-3 text-base font-medium text-slate-700" aria-live="polite">
        {appliedRange
          ? `${languageAware ? t('selectedPeriod') : 'Selected reporting period'}: ${appliedRange.label}`
          : `${languageAware ? t('preview') : 'Preview'}: ${previewRange.startDate} – ${previewRange.endDate}`}
      </p>
      {error && <p className="mt-1 text-sm text-red-600" role="alert">{error}</p>}
    </section>
  );
};

export default DateRangeFilter;
