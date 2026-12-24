import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays, Camera, Check, Eye, Image as ImageIcon, LoaderCircle,
  Pencil, Plus, Search, Trash2, X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import axios from '../../config/axios';
import useAuthStore from '../../store/authStore';
import { useTeacherLanguage } from '../../context/TeacherLanguageContext';
import { extractApiError, translateError } from '../../utils/saveToast';

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

const messages = {
  en: {
    title: 'Activities', add: 'Add Activity (Diiwaan geli)', subtitle: 'Record and review school activities.',
    class: 'Class', chooseClass: 'Dooro fasalka', date: 'Date', category: 'Category', chooseCategory: 'Dooro category',
    description: 'Description', descriptionPlaceholder: 'Describe the activity in detail…', imageOptional: 'Image (optional)',
    chooseImage: 'Choose an image', save: 'Save activity', update: 'Save changes', cancel: 'Cancel',
    creator: 'Teacher / administrator', activity: 'Activity', actions: 'Actions', view: 'View details',
    edit: 'Edit', delete: 'Delete', noActivities: 'No activities match these filters.', loading: 'Loading activities…',
    loadError: 'Could not load activities.', saveSuccess: 'Activity saved.', updateSuccess: 'Activity updated.',
    deleteSuccess: 'Activity deleted.', saveError: 'Could not save the activity.', confirmDelete: 'Delete this activity?',
    filterDateFrom: 'From date', filterDateTo: 'To date', allClasses: 'All classes', allCategories: 'All categories',
    allTeachers: 'All teachers', filterBy: 'Filter activities', clear: 'Clear filters', details: 'Activity details',
    created: 'Created', updated: 'Last updated', noImage: 'No image attached', categoryManagement: 'Manage categories',
    newCategory: 'New category name', addCategory: 'Add category', saveCategory: 'Save category', categorySaved: 'Category saved.',
    categoryDeleted: 'Category deleted.', categoryError: 'Could not save the category.', confirmCategoryDelete: 'Delete this category?',
    imageType: 'Choose a JPG, PNG, or WEBP image (up to 5 MB).', removeImage: 'Remove current image',
    number: '#', teacher: 'Teacher', image: 'Image', selectImage: 'Select image', manage: 'Manage', retry: 'Try again',
  },
  so: {
    title: 'Waxqabadka Fasalka', add: 'Diiwaan geli Waxqabad', subtitle: 'Diiwaangeli oo dib u eeg waxqabadka fasalka.',
    class: 'Fasalka', chooseClass: 'Dooro fasalka', date: 'Taariikhda', category: 'Qaybta', chooseCategory: 'Dooro category',
    description: 'Faahfaahinta', descriptionPlaceholder: 'Si faahfaahsan uga warran waxqabadka…', imageOptional: 'Sawir (ikhtiyaari)',
    chooseImage: 'Dooro sawir', save: 'Kaydi waxqabadka', update: 'Kaydi isbeddellada', cancel: 'Ka noqo',
    creator: 'Macallin / maamule', activity: 'Waxqabad', actions: 'Ficillo', view: 'Eeg faahfaahinta',
    edit: 'Wax ka beddel', delete: 'Tirtir', noActivities: 'Waxqabad ku habboon shaandhadan lama helin.', loading: 'Waxqabadka fasalka ayaa la soo rarayaa…',
    loadError: 'Waxqabadka fasalka lama soo rari karin.', saveSuccess: 'Waxqabadka waa la kaydiyay.', updateSuccess: 'Waxqabadka waa la cusboonaysiiyay.',
    deleteSuccess: 'Waxqabadka waa la tirtiray.', saveError: 'Waxqabadka lama kaydin karin.', confirmDelete: 'Ma tirtiraysaa waxqabadkan?',
    filterDateFrom: 'Taariikhda laga bilaabo', filterDateTo: 'Taariikhda ilaa', allClasses: 'Dhammaan fasallada', allCategories: 'Dhammaan qaybaha',
    allTeachers: 'Dhammaan macallimiinta', filterBy: 'Shaandhee waxqabadka fasalka', clear: 'Nadiifi shaandhada', details: 'Faahfaahinta waxqabadka',
    created: 'La sameeyay', updated: 'Markii u dambaysay', noImage: 'Sawir lama raacin', categoryManagement: 'Maamul qaybaha',
    newCategory: 'Magaca qaybta cusub', addCategory: 'Ku dar qayb', saveCategory: 'Kaydi qaybta', categorySaved: 'Qaybta waa la kaydiyay.',
    categoryDeleted: 'Qaybta waa la tirtiray.', categoryError: 'Qaybta lama kaydin karin.', confirmCategoryDelete: 'Ma tirtiraysaa qaybtan?',
    imageType: 'Dooro sawir JPG, PNG ama WEBP ah (ugu badnaan 5 MB).', removeImage: 'Ka saar sawirka hadda jira',
    number: '#', teacher: 'Macallin', image: 'Sawir', selectImage: 'Dooro sawir', manage: 'Maamul', retry: 'Isku day mar kale',
  },
  ar: {
    title: 'الأنشطة', add: 'إضافة نشاط', subtitle: 'تسجيل أنشطة المدرسة ومراجعتها.',
    class: 'الفصل', chooseClass: 'اختر الفصل', date: 'التاريخ', category: 'الفئة', chooseCategory: 'اختر الفئة',
    description: 'التفاصيل', descriptionPlaceholder: 'اكتب تفاصيل النشاط…', imageOptional: 'صورة (اختياري)',
    chooseImage: 'اختر صورة', save: 'حفظ النشاط', update: 'حفظ التغييرات', cancel: 'إلغاء',
    creator: 'المعلم / المسؤول', activity: 'النشاط', actions: 'الإجراءات', view: 'عرض التفاصيل',
    edit: 'تعديل', delete: 'حذف', noActivities: 'لا توجد أنشطة تطابق عوامل التصفية.', loading: 'جارٍ تحميل الأنشطة…',
    loadError: 'تعذر تحميل الأنشطة.', saveSuccess: 'تم حفظ النشاط.', updateSuccess: 'تم تحديث النشاط.',
    deleteSuccess: 'تم حذف النشاط.', saveError: 'تعذر حفظ النشاط.', confirmDelete: 'هل تريد حذف هذا النشاط؟',
    filterDateFrom: 'من تاريخ', filterDateTo: 'إلى تاريخ', allClasses: 'كل الفصول', allCategories: 'كل الفئات',
    allTeachers: 'كل المعلمين', filterBy: 'تصفية الأنشطة', clear: 'مسح التصفية', details: 'تفاصيل النشاط',
    created: 'تاريخ الإنشاء', updated: 'آخر تحديث', noImage: 'لا توجد صورة', categoryManagement: 'إدارة الفئات',
    newCategory: 'اسم الفئة الجديدة', addCategory: 'إضافة فئة', saveCategory: 'حفظ الفئة', categorySaved: 'تم حفظ الفئة.',
    categoryDeleted: 'تم حذف الفئة.', categoryError: 'تعذر حفظ الفئة.', confirmCategoryDelete: 'هل تريد حذف هذه الفئة؟',
    imageType: 'اختر صورة JPG أو PNG أو WEBP (حتى 5 ميغابايت).', removeImage: 'إزالة الصورة الحالية',
    number: '#', teacher: 'المعلم', image: 'الصورة', selectImage: 'اختر صورة', manage: 'إدارة', retry: 'أعد المحاولة',
  },
};

const initialForm = () => ({ classId: '', categoryId: '', date: today(), description: '' });
const getDisplayDate = (value, language) => {
  if (!value) return '—';
  const date = new Date(`${String(value).slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(language === 'so' ? 'so-SO' : language === 'ar' ? 'ar' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' });
};
const getErrorMessage = (error, fallback) => {
    const { code, message } = extractApiError(error);
    return translateError(code, message || fallback);
  };
const getCreatorName = (activity) => activity.createdBy?.username || activity.createdByName || '—';
const createSubmissionKey = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const ActivityManagement = () => {
  const { user } = useAuthStore();
  const { language } = useTeacherLanguage();
  const t = messages[language] || messages.en;
  const isAdmin = ['admin', 'super_admin', 'school_owner'].includes(user?.role);
  const isArabic = language === 'ar';
  const [classes, setClasses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [creators, setCreators] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [metaLoading, setMetaLoading] = useState(true);
  const [dialog, setDialog] = useState(null);
  const [editingActivity, setEditingActivity] = useState(null);
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [imageFile, setImageFile] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState(null);
  const [filters, setFilters] = useState({ classId: '', categoryId: '', teacherId: '', startDate: '', endDate: '' });
  const [loadError, setLoadError] = useState('');
  const submissionKeyRef = useRef('');

  const updateActivityForm = (field, value) => {
    if (!editingActivity) submissionKeyRef.current = createSubmissionKey();
    setForm((current) => ({ ...current, [field]: value }));
  };

  const loadMetadata = useCallback(async () => {
    setMetaLoading(true);
    try {
      const requests = [axios.get('/activities/classes'), axios.get('/activities/categories')];
      if (isAdmin) requests.push(axios.get('/activities/creators'));
      const responses = await Promise.all(requests);
      setClasses(responses[0].data.classes || []);
      setCategories(responses[1].data.categories || []);
      if (isAdmin) setCreators(responses[2].data.creators || []);
    } catch (error) {
      toast.error(getErrorMessage(error, t.loadError));
    } finally {
      setMetaLoading(false);
    }
  }, [isAdmin, t.loadError]);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
      const { data } = await axios.get('/activities', { params });
      setActivities(data.activities || []);
    } catch (error) {
      const message = getErrorMessage(error, t.loadError);
      setLoadError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [filters, t.loadError]);

  useEffect(() => { loadMetadata(); }, [loadMetadata]);
  useEffect(() => { loadActivities(); }, [loadActivities]);

  useEffect(() => {
    if (!imageFile) {
      setPreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(imageFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const openCreate = () => {
    submissionKeyRef.current = createSubmissionKey();
    setEditingActivity(null);
    setForm(initialForm());
    setImageFile(null);
    setRemoveImage(false);
    setDialog('form');
    loadMetadata();
  };

  const openEdit = (activity) => {
    setEditingActivity(activity);
    setForm({ classId: activity.classId?._id || '', categoryId: activity.categoryId?._id || '', date: String(activity.date).slice(0, 10), description: activity.description || '' });
    setImageFile(null);
    setRemoveImage(false);
    setDialog('form');
  };

  const chooseImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      toast.error(t.imageType);
      event.target.value = '';
      return;
    }
    setImageFile(file);
    setRemoveImage(false);
    if (!editingActivity) submissionKeyRef.current = createSubmissionKey();
  };

  const submitActivity = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    const payload = new FormData();
    Object.entries(form).forEach(([key, value]) => payload.append(key, value));
    if (imageFile) payload.append('image', imageFile);
    if (editingActivity && removeImage) payload.append('removeImage', 'true');
    if (!editingActivity) payload.append('submissionKey', submissionKeyRef.current);
    try {
      const request = editingActivity
        ? axios.put(`/activities/${editingActivity._id}`, payload)
        : axios.post('/activities', payload);
      await request;
      toast.success(editingActivity ? t.updateSuccess : t.saveSuccess);
      setDialog(null);
      submissionKeyRef.current = '';
      await loadActivities();
    } catch (error) {
      toast.error(getErrorMessage(error, t.saveError));
    } finally {
      setSaving(false);
    }
  };

  const deleteActivity = async (activity) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await axios.delete(`/activities/${activity._id}`);
      setActivities((current) => current.filter((item) => item._id !== activity._id));
      setDialog(null);
      toast.success(t.deleteSuccess);
    } catch (error) {
      toast.error(getErrorMessage(error, t.saveError));
    }
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    if (!categoryName.trim() || saving) return;
    setSaving(true);
    try {
      const endpoint = editingCategory ? `/activities/categories/${editingCategory._id}` : '/activities/categories';
      const { data } = editingCategory
        ? await axios.put(endpoint, { name: categoryName })
        : await axios.post(endpoint, { name: categoryName });
      setCategories((current) => editingCategory
        ? current.map((item) => item._id === data.category._id ? data.category : item)
        : [...current, data.category].sort((a, b) => a.name.localeCompare(b.name)));
      setEditingCategory(null);
      setCategoryName('');
      toast.success(t.categorySaved);
    } catch (error) {
      toast.error(getErrorMessage(error, t.categoryError));
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (category) => {
    if (!window.confirm(t.confirmCategoryDelete)) return;
    try {
      await axios.delete(`/activities/categories/${category._id}`);
      setCategories((current) => current.filter((item) => item._id !== category._id));
      toast.success(t.categoryDeleted);
    } catch (error) {
      toast.error(getErrorMessage(error, t.categoryError));
    }
  };

  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const inputClass = 'min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200';
  const sortedActivities = activities;

  return (
    <main dir={isArabic ? 'rtl' : 'ltr'} className="min-h-full w-full bg-slate-50 px-3 py-5 text-slate-900 sm:px-6 sm:py-7 lg:px-8">
      <div className="mx-auto w-full max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-800 to-emerald-700 p-5 text-white shadow-lg sm:p-7">
          <div>
            <p className="text-sm font-semibold text-emerald-200">Quranic Academy</p>
            <h1 className="mt-1 text-3xl font-extrabold sm:text-4xl">{t.title}</h1>
            <p className="mt-2 text-sm text-emerald-100 sm:text-base">{t.subtitle}</p>
          </div>
          <button type="button" onClick={openCreate} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emerald-900 shadow-sm transition hover:bg-emerald-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
            <Plus className="h-5 w-5" aria-hidden="true" />{t.add}
          </button>
        </header>

        {isAdmin && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div><h2 className="text-lg font-bold">{t.categoryManagement}</h2><p className="text-sm text-slate-500">{categories.length} {t.category}</p></div>
              <span className="rounded-full bg-emerald-50 p-2.5 text-emerald-700"><Check className="h-5 w-5" aria-hidden="true" /></span>
            </div>
            <form onSubmit={saveCategory} className="mb-4 flex flex-col gap-2 sm:flex-row">
              <input className={inputClass} value={categoryName} onChange={(event) => setCategoryName(event.target.value)} maxLength={80} placeholder={t.newCategory} aria-label={t.newCategory} required />
              <button type="submit" disabled={saving} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">
                {editingCategory ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{editingCategory ? t.saveCategory : t.addCategory}
              </button>
              {editingCategory && <button type="button" onClick={() => { setEditingCategory(null); setCategoryName(''); }} className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 font-semibold text-slate-700">{t.cancel}</button>}
            </form>
            <div className="flex flex-wrap gap-2">
              {categories.map((category) => (
                <div key={category._id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1.5 text-sm font-medium text-slate-800">
                  <span>{category.name}</span>
                  <button type="button" onClick={() => { setEditingCategory(category); setCategoryName(category.name); }} aria-label={`${t.edit}: ${category.name}`} className="rounded-full p-1.5 text-slate-500 hover:bg-emerald-100 hover:text-emerald-800"><Pencil className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => deleteCategory(category)} aria-label={`${t.delete}: ${category.name}`} className="rounded-full p-1.5 text-slate-500 hover:bg-red-100 hover:text-red-700"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-label={t.filterBy} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-700"><Search className="h-4 w-4" aria-hidden="true" />{t.filterBy}</div>
          <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${isAdmin ? 'xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
            <select className={inputClass} value={filters.classId} onChange={(event) => updateFilter('classId', event.target.value)} aria-label={t.class}>
              <option value="">{t.allClasses}</option>{classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
            <select className={inputClass} value={filters.categoryId} onChange={(event) => updateFilter('categoryId', event.target.value)} aria-label={t.category}>
              <option value="">{t.allCategories}</option>{categories.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
            </select>
            {isAdmin && <select className={inputClass} value={filters.teacherId} onChange={(event) => updateFilter('teacherId', event.target.value)} aria-label={t.creator}>
              <option value="">{t.allTeachers}</option>{creators.map((creator) => <option key={creator._id} value={creator._id}>{creator.name}</option>)}
            </select>}
            <label className="block"><span className="sr-only">{t.filterDateFrom}</span><input className={inputClass} type="date" value={filters.startDate} onChange={(event) => updateFilter('startDate', event.target.value)} aria-label={t.filterDateFrom} /></label>
            <label className="block"><span className="sr-only">{t.filterDateTo}</span><input className={inputClass} type="date" value={filters.endDate} onChange={(event) => updateFilter('endDate', event.target.value)} aria-label={t.filterDateTo} /></label>
          </div>
          {Object.values(filters).some(Boolean) && <button type="button" onClick={() => setFilters({ classId: '', categoryId: '', teacherId: '', startDate: '', endDate: '' })} className="mt-3 text-sm font-semibold text-emerald-700 underline underline-offset-2">{t.clear}</button>}
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {loading || metaLoading ? (
            <div className="flex min-h-52 flex-col items-center justify-center gap-3 text-slate-600"><LoaderCircle className="h-8 w-8 animate-spin text-emerald-700" aria-hidden="true" /><p>{t.loading}</p></div>
          ) : loadError ? (
            <div className="p-10 text-center"><p className="font-semibold text-red-700">{loadError}</p><button type="button" onClick={loadActivities} className="mt-3 rounded-lg bg-emerald-700 px-4 py-2 font-semibold text-white">{t.retry}</button></div>
          ) : sortedActivities.length === 0 ? (
            <div className="flex min-h-56 flex-col items-center justify-center p-8 text-center"><span className="rounded-2xl bg-emerald-50 p-4 text-emerald-700"><CalendarDays className="h-8 w-8" /></span><p className="mt-3 max-w-md text-slate-600">{t.noActivities}</p></div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 md:hidden">
                {sortedActivities.map((activity, index) => (
                  <article key={activity._id} className="p-4">
                    <div className="flex gap-3">
                      {activity.imageUrl ? <img src={activity.imageUrl} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" /> : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400"><ImageIcon className="h-7 w-7" /></div>}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">{activity.categoryId?.name || '—'}</span><span className="text-xs text-slate-400">#{index + 1}</span></div>
                        <h3 className="mt-2 font-bold text-slate-900">{activity.classId?.name || '—'} · {getDisplayDate(activity.date, language)}</h3>
                        <p className="mt-1 line-clamp-2 text-sm text-slate-600">{activity.description}</p>
                        <p className="mt-2 text-sm font-semibold text-emerald-950">{getCreatorName(activity)}</p>
                      </div>
                    </div>
                    <ActivityActions activity={activity} onView={() => { setSelectedActivity(activity); setDialog('details'); }} onEdit={() => openEdit(activity)} onDelete={() => deleteActivity(activity)} t={t} isAdmin={isAdmin} />
                  </article>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="qa-table min-w-full divide-y divide-slate-200">
                  <thead className="bg-slate-50"><tr>
              {[t.number, t.activity, t.class, t.date, t.category, t.teacher, t.image, t.actions].map((label, index) => <th key={`${index}-${label}`} scope="col" className="whitespace-nowrap px-4 py-3 text-start text-xs font-bold uppercase tracking-wide text-slate-600">{label}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {sortedActivities.map((activity, index) => (
                      <tr key={activity._id} className="align-top hover:bg-slate-50/70">
                        <td className="px-4 py-4 text-sm text-slate-500">{index + 1}</td>
                        <td className="max-w-sm px-4 py-4"><p className="line-clamp-3 text-sm text-slate-800">{activity.description}</p></td>
                        <td className="whitespace-nowrap px-4 py-4 text-sm font-semibold text-slate-800">{activity.classId?.name || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-4 text-sm">{getDisplayDate(activity.date, language)}</td>
                        <td className="whitespace-nowrap px-4 py-4"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">{activity.categoryId?.name || '—'}</span></td>
                        <td className="whitespace-nowrap px-4 py-4 text-sm font-bold text-emerald-950">{getCreatorName(activity)}</td>
                        <td className="px-4 py-4">{activity.imageUrl ? <a href={activity.imageUrl} target="_blank" rel="noreferrer" aria-label={t.view} className="inline-flex rounded-lg text-emerald-700 hover:text-emerald-900"><img src={activity.imageUrl} alt="" className="h-12 w-14 rounded-lg object-cover" /></a> : <span className="text-xs text-slate-400">—</span>}</td>
                        <td className="px-4 py-4"><ActivityActions activity={activity} onView={() => { setSelectedActivity(activity); setDialog('details'); }} onEdit={() => openEdit(activity)} onDelete={() => deleteActivity(activity)} t={t} isAdmin={isAdmin} compact /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {dialog && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="activity-dialog-title" className="max-h-[94vh] w-full overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:max-w-2xl sm:rounded-3xl sm:p-7">
            <div className="mb-5 flex items-start justify-between gap-3">
              <h2 id="activity-dialog-title" className="text-2xl font-extrabold text-slate-900">{dialog === 'details' ? t.details : editingActivity ? t.edit : t.add}</h2>
              <button type="button" onClick={() => setDialog(null)} aria-label={t.cancel} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            </div>
            {dialog === 'form' && (
              <form onSubmit={submitActivity} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block"><span className="mb-1.5 block text-sm font-bold">{t.class} *</span><select className={inputClass} value={form.classId} onChange={(event) => updateActivityForm('classId', event.target.value)} required disabled={metaLoading}><option value="">{t.chooseClass}</option>{classes.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
                  <label className="block"><span className="mb-1.5 block text-sm font-bold">{t.date} *</span><input className={inputClass} type="date" value={form.date} onChange={(event) => updateActivityForm('date', event.target.value)} required /></label>
                </div>
                <label className="block"><span className="mb-1.5 block text-sm font-bold">{t.category} *</span><select className={inputClass} value={form.categoryId} onChange={(event) => updateActivityForm('categoryId', event.target.value)} required disabled={metaLoading}><option value="">{t.chooseCategory}</option>{categories.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
                <label className="block"><span className="mb-1.5 block text-sm font-bold">{t.description} *</span><textarea className={`${inputClass} min-h-36 resize-y`} value={form.description} onChange={(event) => updateActivityForm('description', event.target.value)} placeholder={t.descriptionPlaceholder} maxLength={10000} required /></label>
                <div>
                  <span className="mb-1.5 block text-sm font-bold">{t.imageOptional}</span>
                  <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-400 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 hover:border-emerald-500 hover:bg-emerald-50"><Camera className="h-5 w-5 text-emerald-700" />{t.chooseImage}<input type="file" className="sr-only" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={chooseImage} /></label>
                  <p className="mt-1 text-xs text-slate-500">{t.imageType}</p>
                  {(previewUrl || (editingActivity?.imageUrl && !removeImage)) && <div className="relative mt-3 inline-block"><img src={previewUrl || editingActivity.imageUrl} alt="Activity preview" className="max-h-56 max-w-full rounded-2xl object-cover shadow-sm" />{editingActivity?.imageUrl && !imageFile && <label className="mt-2 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={removeImage} onChange={(event) => setRemoveImage(event.target.checked)} />{t.removeImage}</label>}</div>}
                </div>
                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end"><button type="button" onClick={() => setDialog(null)} className="min-h-11 rounded-xl border border-slate-300 px-5 py-2 font-semibold text-slate-700 hover:bg-slate-50">{t.cancel}</button><button type="submit" disabled={saving || metaLoading} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 font-bold text-white hover:bg-emerald-800 disabled:opacity-60">{saving && <LoaderCircle className="h-4 w-4 animate-spin" />}{editingActivity ? t.update : t.save}</button></div>
              </form>
            )}
            {dialog === 'details' && selectedActivity && <ActivityDetails activity={selectedActivity} t={t} language={language} />}
          </section>
        </div>
      )}
    </main>
  );
};

const ActivityActions = ({ activity, onView, onEdit, onDelete, t, compact = false }) => (
  <div className={`flex items-center gap-1.5 ${compact ? 'flex-wrap' : 'mt-3 justify-end border-t border-slate-100 pt-3'}`}>
    <button type="button" onClick={onView} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-50"><Eye className="h-4 w-4" />{t.view}</button>
    <button type="button" onClick={onEdit} aria-label={`${t.edit}: ${activity.classId?.name || t.activity}`} className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-bold text-slate-700 hover:bg-slate-100"><Pencil className="h-4 w-4" />{compact ? '' : t.edit}</button>
    <button type="button" onClick={onDelete} aria-label={`${t.delete}: ${activity.classId?.name || t.activity}`} className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-bold text-red-700 hover:bg-red-50"><Trash2 className="h-4 w-4" />{compact ? '' : t.delete}</button>
  </div>
);

const ActivityDetails = ({ activity, t, language }) => (
  <div className="space-y-4">
    {activity.imageUrl ? <img src={activity.imageUrl} alt={activity.description} className="max-h-96 w-full rounded-2xl bg-slate-100 object-contain" /> : <div className="flex min-h-32 items-center justify-center rounded-2xl bg-slate-50 text-slate-400"><ImageIcon className="h-9 w-9" /><span className="ms-2">{t.noImage}</span></div>}
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {[[t.class, activity.classId?.name], [t.date, getDisplayDate(activity.date, language)], [t.category, activity.categoryId?.name], [t.creator, getCreatorName(activity)], [t.created, new Date(activity.createdAt).toLocaleString(language)], [t.updated, new Date(activity.updatedAt).toLocaleString(language)]].map(([label, value]) => <div key={label} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className="mt-1 break-words font-bold text-slate-900">{value || '—'}</dd></div>)}
    </dl>
    <div className="rounded-xl border border-slate-200 p-4"><h3 className="mb-2 text-sm font-bold text-slate-600">{t.description}</h3><p className="whitespace-pre-wrap break-words leading-7 text-slate-800">{activity.description}</p></div>
  </div>
);

export default ActivityManagement;
