import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, LoaderCircle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { HalaqaAPI } from '../../api/halaqa';
import useClassesStore from '../../store/classesStore';
import useStudentsStore from '../../store/studentsStore';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};
import HalaqaCard from './HalaqaCard';

const getId = (value) => String(value?._id || value || '');
const EMPTY_FORM = { name: '' };

const getInitials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase();

// Inputs are deliberately easy to see: filled background, 2px border, dark text.
const fieldClass =
  'min-h-12 w-full rounded-xl border-2 border-slate-300 bg-slate-50 px-3.5 text-base font-medium text-slate-900 shadow-sm outline-none transition ' +
  'placeholder:font-normal placeholder:text-slate-500 hover:border-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-100';

const Tile = ({ label, value, tone }) => (
  <div className={`rounded-2xl p-4 ring-1 ${tone}`}>
    <p className="text-sm font-semibold opacity-80">{label}</p>
    <p className="mt-1 text-4xl font-extrabold tracking-tight">{value}</p>
  </div>
);

const SubcisManage = ({ adminMode = false }) => {
  const { students, fetchStudents, loading: studentsLoading } = useStudentsStore();
  const { classes, fetchClasses } = useClassesStore();
  const [halaqas, setHalaqas] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!adminMode);
  const [loadError, setLoadError] = useState('');

  const loadHalaqas = async (classId = '') => {
    if (adminMode && !classId) {
      setHalaqas([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setLoadError('');
      const { data } = await HalaqaAPI.getAll(classId ? { classId } : undefined);
      setHalaqas(data);
    } catch (error) {
      const message = apiErr(error, 'Xalaqooyinka lama soo gelin karin.');
      setLoadError(message);
      setHalaqas([]);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!adminMode) loadHalaqas();
    fetchStudents();
    fetchClasses();
  }, [adminMode, fetchClasses, fetchStudents]);

  useEffect(() => {
    if (adminMode) return;
    if (!selectedClassId && classes.length) setSelectedClassId(getId(classes[0]));
  }, [adminMode, classes, selectedClassId]);

  const handleClassChange = (event) => {
    const classId = event.target.value;
    setSelectedClassId(classId);
    if (adminMode) {
      setHalaqas([]);
      setLoadError('');
      if (classId) loadHalaqas(classId);
    }
  };

  const classStudents = useMemo(
    () => selectedClassId
      ? students.filter((student) => getId(student.class) === selectedClassId && student.educationCategory !== 'HIGAAD')
      : [],
    [students, selectedClassId]
  );
  const studentById = useMemo(() => new Map(students.map((student) => [getId(student), student])), [students]);
  const studentAssignments = useMemo(() => {
    const assignments = new Map();
    halaqas.forEach((halaqa) => {
      (halaqa.students || []).forEach((student) => assignments.set(getId(student), halaqa.name));
    });
    return assignments;
  }, [halaqas]);
  const classHalaqas = useMemo(() => halaqas.filter((halaqa) => (
    getId(halaqa.class) === selectedClassId
    || (!halaqa.class && halaqa.students?.some((student) => (
      classStudents.some((classStudent) => getId(classStudent) === getId(student))
    )))
  )), [halaqas, selectedClassId, classStudents]);
  const assignedCount = useMemo(
    () => classStudents.filter((student) => studentAssignments.has(getId(student))).length,
    [classStudents, studentAssignments]
  );
  const closeModal = () => {
    setModal(null);
    setForm(EMPTY_FORM);
    setSelectedStudentIds([]);
  };

  const openEdit = (halaqa) => {
    setForm({ name: halaqa.name });
    setSelectedStudentIds((halaqa.students || []).map(getId));
    setModal({ mode: 'edit', halaqa });
  };

  const toggleStudent = (studentId) => {
    setSelectedStudentIds((current) => (
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId]
    ));
  };

  const saveHalaqa = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      toast.error('Geli magaca xalaqada.');
      return;
    }
    if (!selectedClassId) {
      toast.error('Marka hore fasalka dooro.');
      return;
    }

    setSaving(true);
    try {
      if (modal.mode === 'create') {
        const { data } = await HalaqaAPI.create({
          name: form.name.trim(),
          classId: selectedClassId,
          studentIds: selectedStudentIds,
        });
        const movedIds = new Set(selectedStudentIds);
        setHalaqas((current) => [
          data,
          ...current.map((item) => ({
            ...item,
            students: (item.students || []).filter((student) => !movedIds.has(getId(student))),
          })),
        ]);
        toast.success('Xalaqada cusub waa la abuuray.');
      } else {
        const currentHalaqa = modal.halaqa;
        const { data: savedHalaqa } = await HalaqaAPI.update(currentHalaqa._id, {
          name: form.name.trim(),
          classId: selectedClassId,
          students: selectedStudentIds,
        });
        const movedIds = new Set(selectedStudentIds);
        setHalaqas((current) => current.map((item) => (
          item._id === currentHalaqa._id
            ? savedHalaqa
            : { ...item, students: (item.students || []).filter((student) => !movedIds.has(getId(student))) }
        )));
        toast.success('Xalaqada iyo ardaydeedaba waa la kaydiyay.');
      }
      closeModal();
    } catch (error) {
      toast.error(apiErr(error, 'Kaydintu way fashilantay.'));
    } finally {
      setSaving(false);
    }
  };

  const deleteHalaqa = async () => {
    if (modal?.mode !== 'delete') return;
    const halaqa = modal.halaqa;
    setSaving(true);
    try {
      await HalaqaAPI.remove(halaqa._id);
      setHalaqas((current) => current.filter((item) => item._id !== halaqa._id));
      closeModal();
      toast.success('Xalaqada waa la tirtiray.');
    } catch (error) {
      toast.error(apiErr(error, 'Xalaqada lama tirtirin karin.'));
    } finally {
      setSaving(false);
    }
  };

  const modalContent = modal && (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="halaqa-modal-title"
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <header className="flex items-start justify-between gap-4 bg-gradient-to-r from-emerald-800 to-amber-600 px-5 py-4 text-white sm:px-7">
          <div className="min-w-0">
            <h2 id="halaqa-modal-title" className="text-xl font-extrabold sm:text-2xl">
              {modal.mode === 'create'
                ? 'Abuur xalaqo cusub + dooro ardayda'
                : modal.mode === 'edit'
                  ? 'Maamul xalaqada + ardayda ku jirta / ka wareegaysa'
                  : 'Xaqiiji tirtiridda xalaqada'}
            </h2>
            <p className="mt-1 text-sm text-emerald-100">
              {classes.find((item) => getId(item) === selectedClassId)?.name || 'Fasalka'}
            </p>
          </div>
          <button type="button" onClick={closeModal} disabled={saving} className="-mr-2 shrink-0 rounded-full p-2 transition hover:bg-white/15 disabled:opacity-50" aria-label="Xir">
            <X size={22} />
          </button>
        </header>

        {modal.mode === 'delete' ? (
          <>
            <div className="px-5 py-6 sm:px-7">
              <p className="text-lg text-slate-800">
                Ma hubtaa inaad tirtirayso <strong className="text-slate-950">{modal.halaqa.name}</strong>?
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Ardayda iyo diiwaannadooda lama tirtiri doono; kaliya xalaqadan ayaa la saari doonaa.
              </p>
            </div>
            <footer className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
              <button type="button" onClick={closeModal} disabled={saving} className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-6 font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50">
                Ka Noqo
              </button>
              <button type="button" onClick={deleteHalaqa} disabled={saving} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 font-bold text-white shadow-lg shadow-rose-500/30 transition hover:bg-rose-700 disabled:opacity-60">
                {saving && <LoaderCircle className="animate-spin" size={17} />}
                Haa, Tirtir
              </button>
            </footer>
          </>
        ) : (
          <form onSubmit={saveHalaqa} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-slate-700">Magaca xalaqada</span>
                <input
                  autoFocus
                  dir="auto"
                  value={form.name}
                  onChange={(event) => setForm({ name: event.target.value })}
                  className={`${fieldClass} text-lg font-bold`}
                  placeholder="Geli magaca xalaqada"
                  required
                />
              </label>

              <div className={`grid grid-cols-1 gap-3 ${modal.mode === 'edit' ? 'sm:grid-cols-2 xl:grid-cols-4' : 'sm:grid-cols-3'}`}>
                <Tile label="Ardayga Fasalka" value={classStudents.length} tone="bg-emerald-50 text-emerald-900 ring-emerald-200" />
                <Tile label="Arday xalaqo leh (fasalkan)" value={assignedCount} tone="bg-emerald-50 text-emerald-900 ring-emerald-200" />
                <Tile label="Arday aan weli xalaqo ku jirin" value={classStudents.length - assignedCount} tone="bg-amber-50 text-amber-900 ring-amber-200" />
                {modal.mode === 'edit' && (
                  <Tile label="Arday xalaqadan ku jira" value={selectedStudentIds.length} tone="bg-emerald-50 text-emerald-900 ring-emerald-200" />
                )}
              </div>

              <div>
                <div className="mb-3">
                  <h3 className="text-lg font-bold text-slate-900">
                    {modal.mode === 'create'
                      ? 'Dooro ardayda xalaqadan cusub'
                      : `Maamul ardayda xalaqadan (${selectedStudentIds.length})`}
                  </h3>
                  {modal.mode === 'edit' && (
                    <p className="mt-1 text-sm text-slate-500">
                      Ardayda la calaamadeeyay waxay ku jiraan xalaqadan. Calaamadda ka qaad si aad uga saarto ama u wareejiso xalaqo kale.
                    </p>
                  )}
                </div>
                <p className="mb-3 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-900 ring-1 ring-amber-200">
                  NB: Arday kasta waxaa loogu talagalay inuu ku jiro hal xalaqo oo keliya. Haddii aad doorato arday hore ugu jiray xalaqo kale, nidaamku si toos ah buu uga saarayaa xalaqadii hore kuna wareejinayaa xalaqadan.
                </p>

                <div className="max-h-80 overflow-y-auto rounded-2xl ring-1 ring-slate-200">
                  {studentsLoading ? (
                    <div className="flex items-center justify-center gap-2 p-8 text-slate-500"><LoaderCircle className="animate-spin" size={18} /> Soo degaya...</div>
                  ) : classStudents.length ? classStudents.map((student) => {
                    const id = getId(student);
                    const checked = selectedStudentIds.includes(id);
                    const currentHalaqa = studentAssignments.get(id);
                    return (
                      <label
                        key={id}
                        className={`flex cursor-pointer items-center gap-3 border-b border-slate-100 p-3 transition last:border-b-0 ${checked ? 'bg-emerald-50' : 'hover:bg-slate-50'}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStudent(id)}
                          className="h-5 w-5 shrink-0 rounded border-slate-400 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-sm font-bold text-white">
                          {getInitials(student.fullname) || '?'}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span dir="auto" className="block font-bold text-slate-900">{student.fullname}</span>
                          <span className={`mt-0.5 block text-xs font-medium ${checked ? 'text-emerald-700' : currentHalaqa ? 'text-amber-700' : 'text-slate-500'}`}>
                            {checked
                              ? modal.mode === 'edit' ? 'Xalaqadan ku jira' : 'Waa lagu dari doonaa xalaqadan'
                              : currentHalaqa
                                ? `Ku jira: ${currentHalaqa}`
                                : 'Weli xalaqo kuma jiro'}
                          </span>
                        </span>
                        {checked && <Check size={20} className="shrink-0 text-emerald-600" aria-hidden="true" />}
                      </label>
                    );
                  }) : (
                    <p className="p-6 text-center text-sm text-slate-500">
                      {selectedClassId ? 'Fasalkan arday kuma jiro.' : 'Marka hore fasalka dooro.'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <footer className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-slate-50 px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-7">
              <button type="button" onClick={closeModal} disabled={saving} className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-6 font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50">
                Ka noqo
              </button>
              <button type="submit" disabled={saving} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-amber-600 px-8 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-60">
                {saving && <LoaderCircle className="animate-spin" size={17} />}
                Kaydi
              </button>
            </footer>
          </form>
        )}
      </section>
    </div>
  );

  const selectedClassName = classes.find((item) => getId(item) === selectedClassId)?.name;

  return (
    // Full width: no rounded wrapper / padding box, so the page runs edge to edge.
    <div className="relative min-h-full w-full bg-slate-50">
      {/* Full-bleed hero */}
      <header className="relative isolate w-full overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-800 to-amber-600 px-5 pb-20 pt-8 text-white sm:px-8 sm:pb-24 sm:pt-10 lg:px-12">
        <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-amber-400/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-400/30 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)', backgroundSize: '22px 22px' }}
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/30 backdrop-blur sm:h-16 sm:w-16">
            <BookOpen className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold tracking-wide ring-1 ring-white/25 backdrop-blur">Subcis</span>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-5xl">Maamul xalaqooyinka</h1>
            <p className="mt-2 max-w-2xl text-base text-emerald-100 sm:text-lg">Dooro fasal, abuur xalaqooyin, oo maamul ardayda ku jirta.</p>
          </div>
        </div>
      </header>

      <main className="w-full space-y-6 px-3 pb-10 sm:px-5 lg:px-8">
        {/* Class picker + stats (overlaps the hero) */}
        <section className="-mt-12 rounded-3xl bg-white p-4 shadow-xl ring-1 ring-slate-200 sm:-mt-14 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_1fr] lg:items-end">
            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">Fasalka</span>
              <select
                value={selectedClassId}
                onChange={handleClassChange}
                className={fieldClass}
              >
                <option value="">-- Dooro Fasalka --</option>
                {classes.map((classItem) => <option key={getId(classItem)} value={getId(classItem)}>{classItem.name}</option>)}
              </select>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Tile label="Xalaqooyinka fasalka" value={classHalaqas.length} tone="bg-gradient-to-br from-emerald-600 to-emerald-600 text-white ring-transparent shadow-lg shadow-emerald-500/30" />
              <Tile label="Arday xalaqo leh (fasalkan)" value={assignedCount} tone="bg-emerald-50 text-emerald-800 ring-emerald-200" />
              <Tile label="Arday aan weli xalaqo ku jirin" value={classStudents.length - assignedCount} tone="bg-amber-50 text-amber-800 ring-amber-200" />
            </div>
          </div>
          {adminMode && selectedClassId && (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setSelectedStudentIds([]);
                  setModal({ mode: 'create' });
                }}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-700 to-amber-600 px-5 font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110"
              >
                <Plus size={18} /> Abuur xalaqo
              </button>
            </div>
          )}
        </section>

        {/* Halaqa grid */}
        {loading ? (
          <div className="flex justify-center py-20 text-emerald-600"><LoaderCircle className="animate-spin" size={32} /></div>
        ) : loadError ? (
          <div className="rounded-3xl border-2 border-dashed border-rose-200 bg-rose-50 px-5 py-16 text-center">
            <h2 className="text-xl font-bold text-rose-800">Xalaqooyinka lama soo gelin karin</h2>
            <p className="mt-2 text-sm text-rose-700">{loadError}</p>
            <button type="button" onClick={() => selectedClassId ? loadHalaqas(selectedClassId) : fetchClasses()} className="mt-4 min-h-12 rounded-xl bg-rose-600 px-5 font-bold text-white">
              Dib u isku day
            </button>
          </div>
        ) : classHalaqas.length ? (
          <section aria-label={selectedClassName ? `Xalaqooyinka ${selectedClassName}` : 'Xalaqooyinka'}>
            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
              {classHalaqas.map((halaqa, index) => (
                <HalaqaCard key={halaqa._id} halaqa={halaqa} index={index} studentById={studentById}>
                  <button type="button" onClick={() => openEdit(halaqa)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 text-base font-bold text-emerald-700 transition hover:bg-emerald-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-200">
                    <Pencil size={18} /> Edit
                  </button>
                  <button type="button" onClick={() => setModal({ mode: 'delete', halaqa })} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-rose-50 px-3 text-base font-bold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200">
                    <Trash2 size={18} /> Tirtir
                  </button>
                </HalaqaCard>
              ))}
            </ul>
          </section>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 px-5 py-16 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-emerald-500 shadow-sm"><BookOpen size={32} /></span>
            <h2 className="text-xl font-bold text-slate-900">{selectedClassId ? 'Fasalkan weli xalaqo laguma abuurin' : 'Marka hore fasalka dooro'}</h2>
            <p className="text-sm text-slate-600">Xalaqooyin cusub waxaa laga abuurayaa qaybta abuurista.</p>
          </div>
        )}
      </main>

      {modalContent}
    </div>
  );
};

export default SubcisManage;
