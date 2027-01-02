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

/* ----------------------------- shared styles ----------------------------- */
const fieldClass =
  'min-h-[52px] w-full rounded-xl border border-[#E9E4F2] bg-white px-4 py-3 text-base font-medium text-[#1F1B2E] shadow-sm outline-none transition placeholder:font-normal placeholder:text-[#6E6782] focus:border-[#6D4AA8] focus:ring-4 focus:ring-[#6D4AA8]/15';
const secondaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-6 text-base font-semibold text-[#1F1B2E] transition hover:bg-[#EDE7F8] disabled:opacity-50';
const primaryBtnCls =
  'inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#6D4AA8] px-8 text-base font-bold text-white shadow-lg shadow-[#6D4AA8]/30 transition hover:bg-[#5A3C8E] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25 disabled:cursor-not-allowed disabled:opacity-50';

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
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-[#E9E4F2] bg-white shadow-2xl sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-4 bg-[#6D4AA8] px-5 py-4 text-white sm:px-7">
          <div className="min-w-0">
            <h2 id="halaqa-modal-title" className="text-xl font-extrabold sm:text-2xl">
              {modal.mode === 'create'
                ? 'Abuur xalaqo cusub + dooro ardayda'
                : modal.mode === 'edit'
                  ? 'Maamul xalaqada + ardayda ku jirta / ka wareegaysa'
                  : 'Xaqiiji tirtiridda xalaqada'}
            </h2>
            <p className="mt-1 text-sm text-white/80">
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
              <p className="text-lg text-[#1F1B2E]">
                Ma hubtaa inaad tirtirayso <strong className="text-[#1F1B2E]">{modal.halaqa.name}</strong>?
              </p>
              <p className="mt-2 text-base text-[#6E6782]">
                Ardayda iyo diiwaannadooda lama tirtiri doono; kaliya xalaqadan ayaa la saari doonaa.
              </p>
            </div>
            <footer className="flex flex-col-reverse gap-3 border-t border-[#E9E4F2] bg-[#F7F5FA] px-5 py-4 sm:flex-row sm:justify-end sm:px-7">
              <button type="button" onClick={closeModal} disabled={saving} className={secondaryBtnCls}>
                Ka Noqo
              </button>
              <button type="button" onClick={deleteHalaqa} disabled={saving} className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-rose-600 px-6 text-base font-bold text-white shadow-lg shadow-rose-500/30 transition hover:bg-rose-700 disabled:opacity-60">
                {saving && <LoaderCircle className="animate-spin" size={17} />}
                Haa, Tirtir
              </button>
            </footer>
          </>
        ) : (
          <form onSubmit={saveHalaqa} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-7">
              <label className="block">
                <span className="mb-2 block text-base font-semibold text-[#1F1B2E]">Magaca xalaqada</span>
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
                <Tile label="Ardayga Fasalka" value={classStudents.length} tone="bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]" />
                <Tile label="Arday xalaqo leh (fasalkan)" value={assignedCount} tone="bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]" />
                <Tile label="Arday aan weli xalaqo ku jirin" value={classStudents.length - assignedCount} tone="bg-amber-50 text-amber-900 ring-amber-200" />
                {modal.mode === 'edit' && (
                  <Tile label="Arday xalaqadan ku jira" value={selectedStudentIds.length} tone="bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]" />
                )}
              </div>

              <div>
                <div className="mb-3">
                  <h3 className="text-lg font-bold text-[#1F1B2E]">
                    {modal.mode === 'create'
                      ? 'Dooro ardayda xalaqadan cusub'
                      : `Maamul ardayda xalaqadan (${selectedStudentIds.length})`}
                  </h3>
                  {modal.mode === 'edit' && (
                    <p className="mt-1 text-base text-[#6E6782]">
                      Ardayda la calaamadeeyay waxay ku jiraan xalaqadan. Calaamadda ka qaad si aad uga saarto ama u wareejiso xalaqo kale.
                    </p>
                  )}
                </div>
                <p className="mb-3 rounded-xl bg-amber-50 p-3 text-base leading-7 text-amber-900 ring-1 ring-amber-200">
                  NB: Arday kasta waxaa loogu talagalay inuu ku jiro hal xalaqo oo keliya. Haddii aad doorato arday hore ugu jiray xalaqo kale, nidaamku si toos ah buu uga saarayaa xalaqadii hore kuna wareejinayaa xalaqadan.
                </p>

                <div className="max-h-80 overflow-y-auto rounded-2xl border border-[#E9E4F2]">
                  {studentsLoading ? (
                    <div className="flex items-center justify-center gap-2 p-8 text-[#6E6782]"><LoaderCircle className="animate-spin" size={18} /> Soo degaya...</div>
                  ) : classStudents.length ? classStudents.map((student) => {
                    const id = getId(student);
                    const checked = selectedStudentIds.includes(id);
                    const currentHalaqa = studentAssignments.get(id);
                    return (
                      <label
                        key={id}
                        className={`flex cursor-pointer items-center gap-3 border-b border-[#E9E4F2] p-3 transition last:border-b-0 ${checked ? 'bg-[#F3EFFA]' : 'hover:bg-[#F7F5FA]'}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStudent(id)}
                          className="h-5 w-5 shrink-0 rounded border-[#E9E4F2] accent-[#6D4AA8]"
                        />
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6D4AA8] text-sm font-bold text-white">
                          {getInitials(student.fullname) || '?'}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span dir="auto" className="block text-base font-bold text-[#1F1B2E]">{student.fullname}</span>
                          <span className={`mt-0.5 block text-sm font-medium ${checked ? 'text-[#6D4AA8]' : currentHalaqa ? 'text-amber-700' : 'text-[#6E6782]'}`}>
                            {checked
                              ? modal.mode === 'edit' ? 'Xalaqadan ku jira' : 'Waa lagu dari doonaa xalaqadan'
                              : currentHalaqa
                                ? `Ku jira: ${currentHalaqa}`
                                : 'Weli xalaqo kuma jiro'}
                          </span>
                        </span>
                        {checked && <Check size={20} className="shrink-0 text-[#6D4AA8]" aria-hidden="true" />}
                      </label>
                    );
                  }) : (
                    <p className="p-6 text-center text-base text-[#6E6782]">
                      {selectedClassId ? 'Fasalkan arday kuma jiro.' : 'Marka hore fasalka dooro.'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <footer className="flex flex-col-reverse gap-3 border-t border-[#E9E4F2] bg-[#F7F5FA] px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-7">
              <button type="button" onClick={closeModal} disabled={saving} className={secondaryBtnCls}>
                Ka noqo
              </button>
              <button type="submit" disabled={saving} className={primaryBtnCls}>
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
    <div className="relative min-h-full w-full bg-[#F7F5FA]">
      {/* Header — flat white band, side padding, purple badge */}
      <header className="w-full border-b border-[#E9E4F2] bg-white py-6">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]">
                <BookOpen className="h-7 w-7" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-bold text-[#1F1B2E] sm:text-4xl">Maamul xalaqooyinka</h1>
                <p className="mt-1 max-w-2xl text-base text-[#6E6782] sm:text-lg">Dooro fasal, abuur xalaqooyin, oo maamul ardayda ku jirta.</p>
              </div>
            </div>
            {adminMode && selectedClassId && (
              <button
                type="button"
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setSelectedStudentIds([]);
                  setModal({ mode: 'create' });
                }}
                className={primaryBtnCls}
              >
                <Plus size={18} /> Abuur xalaqo
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-6 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
        {/* Class picker + stats */}
        <section className="rounded-2xl border border-[#E9E4F2] bg-white p-4 sm:p-6">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,22rem)_1fr] lg:items-end">
            <label className="block">
              <span className="mb-2 block text-base font-semibold text-[#1F1B2E]">Fasalka</span>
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
              <Tile label="Xalaqooyinka fasalka" value={classHalaqas.length} tone="bg-[#6D4AA8] text-white ring-transparent shadow-lg shadow-[#6D4AA8]/30" />
              <Tile label="Arday xalaqo leh (fasalkan)" value={assignedCount} tone="bg-[#F3EFFA] text-[#6D4AA8] ring-[#E9E4F2]" />
              <Tile label="Arday aan weli xalaqo ku jirin" value={classStudents.length - assignedCount} tone="bg-amber-50 text-amber-800 ring-amber-200" />
            </div>
          </div>
        </section>

        {/* Halaqa grid */}
        {loading ? (
          <div className="flex justify-center py-20 text-[#6D4AA8]"><LoaderCircle className="animate-spin" size={32} /></div>
        ) : loadError ? (
          <div className="rounded-2xl border-2 border-dashed border-rose-200 bg-rose-50 px-5 py-16 text-center">
            <h2 className="text-xl font-bold text-rose-800">Xalaqooyinka lama soo gelin karin</h2>
            <p className="mt-2 text-base text-rose-700">{loadError}</p>
            <button type="button" onClick={() => selectedClassId ? loadHalaqas(selectedClassId) : fetchClasses()} className="mt-4 min-h-[52px] rounded-xl bg-rose-600 px-5 text-base font-bold text-white">
              Dib u isku day
            </button>
          </div>
        ) : classHalaqas.length ? (
          <section aria-label={selectedClassName ? `Xalaqooyinka ${selectedClassName}` : 'Xalaqooyinka'}>
            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
              {classHalaqas.map((halaqa, index) => (
                <HalaqaCard key={halaqa._id} halaqa={halaqa} index={index} studentById={studentById}>
                  <button type="button" onClick={() => openEdit(halaqa)} className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-[#F3EFFA] px-4 text-base font-bold text-[#6D4AA8] ring-1 ring-[#E9E4F2] transition hover:bg-[#EDE7F8] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6D4AA8]/25">
                    <Pencil size={18} /> Edit
                  </button>
                  <button type="button" onClick={() => setModal({ mode: 'delete', halaqa })} className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl bg-rose-50 px-4 text-base font-bold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-rose-200">
                    <Trash2 size={18} /> Tirtir
                  </button>
                </HalaqaCard>
              ))}
            </ul>
          </section>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[#E9E4F2] bg-white px-5 py-16 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F3EFFA] text-[#6D4AA8] ring-1 ring-[#E9E4F2]"><BookOpen size={32} /></span>
            <h2 className="text-xl font-bold text-[#1F1B2E]">{selectedClassId ? 'Fasalkan weli xalaqo laguma abuurin' : 'Marka hore fasalka dooro'}</h2>
            <p className="text-base text-[#6E6782]">Xalaqooyin cusub waxaa laga abuurayaa qaybta abuurista.</p>
          </div>
        )}
      </main>

      {modalContent}
    </div>
  );
};

export default SubcisManage;