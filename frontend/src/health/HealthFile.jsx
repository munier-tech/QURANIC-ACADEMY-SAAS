import React, { useState, useEffect, useRef } from "react";
import { FiEdit2, FiTrash2, FiSearch, FiXCircle } from "react-icons/fi";
import { useHealthStore } from "../store/healthStore";
import useStudentsStore from "../store/studentsStore";
import { useTeacherLanguage } from "../context/TeacherLanguageContext";

const HealthFile = () => {
  const { t, language } = useTeacherLanguage();
  const [activeTab, setActiveTab] = useState("create");

  return (
    <div dir={language === "ar" ? "rtl" : "ltr"} className="min-h-screen bg-gray-100 p-8 font-sans">
      <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-2xl overflow-hidden">
        <header className="bg-gradient-to-r from-emerald-600 to-emerald-600 p-6 text-white text-center">
          <h1 className="text-3xl font-bold">{t("healthTitle")}</h1>
          <p className="mt-1 text-sm opacity-90">{t("healthDescription")}</p>
        </header>

        <nav className="flex justify-center bg-gray-50 p-2 border-b">
          <button
            onClick={() => setActiveTab("create")}
            className={`px-6 py-3 text-lg font-medium rounded-lg transition-all transform hover:scale-105 ${
              activeTab === "create"
                ? "bg-emerald-600 text-white shadow-lg"
                : "text-gray-700 hover:bg-gray-200"
            }`}
          >
            {t("healthCreateTab")}
          </button>
          <button
            onClick={() => setActiveTab("view")}
            className={`px-6 py-3 text-lg font-medium rounded-lg transition-all transform hover:scale-105 ml-4 ${
              activeTab === "view"
                ? "bg-emerald-600 text-white shadow-lg"
                : "text-gray-700 hover:bg-gray-200"
            }`}
          >
            {t("healthViewTab")}
          </button>
        </nav>

        <div className="p-8">
          {activeTab === "create" ? <CreateHealthRecordTab /> : <ViewHealthRecordsTab />}
        </div>
      </div>
    </div>
  );
};

const CreateHealthRecordTab = () => {
  const { t, language } = useTeacherLanguage();
  const { addHealthRecord, loading: healthLoading } = useHealthStore();
  const { students, fetchStudents, loading: studentsLoading } = useStudentsStore();

  const [formData, setFormData] = useState({
    student: null,
    date: "",
    condition: "",
    treated: false,
    note: "",
  });

  const [studentSearchQuery, setStudentSearchQuery] = useState("");
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowStudentDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const filteredStudents = students.filter(
    (student) =>
      student.isActive !== false &&
      student.fullname.toLowerCase().includes(studentSearchQuery.toLowerCase())
  );

  const selectStudent = (student) => {
    setStudentSearchQuery(student.fullname);
    setFormData({ ...formData, student });
    setShowStudentDropdown(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!formData.student) {
      alert(t("healthSelectStudentAlert"));
      return;
    }
    const payload = { ...formData, student: formData.student._id };
    const result = await addHealthRecord(payload, t);
    if (!result?.success) return;
    setFormData({
      student: null,
      date: "",
      condition: "",
      treated: false,
      note: "",
    });
    setStudentSearchQuery("");
  };

  return (
    <form dir={language === "ar" ? "rtl" : "ltr"} onSubmit={handleCreate} className="space-y-6">
      {/* Student Search Input */}
      <div className="mb-6 relative" ref={dropdownRef}>
        <label className="block text-sm font-semibold text-gray-700 mb-2">{t("healthChooseStudent")}</label>
        <div className="relative">
          <input
            type="text"
            placeholder={t("healthSearchStudent")}
            value={studentSearchQuery}
            onChange={(e) => {
              setStudentSearchQuery(e.target.value);
              setShowStudentDropdown(true);
              if (e.target.value === "") {
                setFormData({ ...formData, student: null });
              }
            }}
            onFocus={() => setShowStudentDropdown(true)}
            className="w-full border-2 border-gray-300 px-5 py-3 rounded-xl focus:ring-4 focus:ring-emerald-200 focus:border-emerald-500 transition-all text-lg pl-12"
          />
          <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          {studentSearchQuery && (
            <button
              type="button"
              onClick={() => {
                setStudentSearchQuery("");
                setFormData({ ...formData, student: null });
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-red-500 transition-colors"
            >
              <FiXCircle size={20} />
            </button>
          )}
        </div>
        {showStudentDropdown && (
          <div className="absolute z-20 mt-2 w-full bg-white border border-gray-300 rounded-lg shadow-xl max-h-60 overflow-y-auto">
            {studentsLoading ? (
              <div className="p-4 text-center text-gray-500">{t("healthLoadingStudents")}</div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-4 text-center text-gray-500">{t("healthNoStudentsFound")}</div>
            ) : (
              filteredStudents.map((student) => (
                <div
                  key={student._id}
                  className="p-4 flex justify-between items-center hover:bg-emerald-50 cursor-pointer border-b border-gray-100 last:border-0"
                  onClick={() => selectStudent(student)}
                >
                  <div>
                    <div className="font-medium text-gray-800">{student.fullname}</div>
                    <div className="text-sm text-gray-500">
                      {t("healthClass")}: {student.class?.name || "N/A"}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
        {formData.student && (
          <div className="mt-2 text-sm text-green-600 flex items-center">
            <span className="font-medium">{t("healthSelectedStudent")}:</span>
            <span className="ml-2 bg-green-100 text-green-800 px-3 py-1 rounded-full">
              {formData.student.fullname}
            </span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">{t("healthDate")}</label>
          <input
            type="date"
            value={formData.date}
            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
            className="w-full border-2 border-gray-300 px-4 py-3 rounded-xl focus:ring-4 focus:ring-emerald-200 focus:border-emerald-500 transition-all"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 mb-2">{t("healthCondition")}</label>
          <input
            type="text"
            placeholder={t("healthConditionPlaceholder")}
            value={formData.condition}
            onChange={(e) => setFormData({ ...formData, condition: e.target.value })}
            className="w-full border-2 border-gray-300 px-4 py-3 rounded-xl focus:ring-4 focus:ring-emerald-200 focus:border-emerald-500 transition-all"
            required
          />
        </div>
      </div>

      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2">{t("healthNote")}</label>
        <textarea
          placeholder={t("healthNotePlaceholder")}
          value={formData.note}
          onChange={(e) => setFormData({ ...formData, note: e.target.value })}
          className="w-full border-2 border-gray-300 px-4 py-3 rounded-xl focus:ring-4 focus:ring-emerald-200 focus:border-emerald-500 transition-all h-32"
        />
      </div>

      <div className="flex items-center">
        <input
          type="checkbox"
          checked={formData.treated}
          onChange={(e) => setFormData({ ...formData, treated: e.target.checked })}
          className="h-5 w-5 text-emerald-600 focus:ring-emerald-500 border-gray-300 rounded"
        />
        <label className="ml-3 block text-sm font-medium text-gray-700">{t("healthTreated")}</label>
      </div>

      <button
        type="submit"
        disabled={healthLoading || !formData.student}
        className={`w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-6 rounded-xl transition-all shadow-md ${
          healthLoading || !formData.student ? "opacity-60 cursor-not-allowed" : "hover:shadow-lg"
        }`}
      >
        {healthLoading ? t("healthSaving") : t("healthSave")}
      </button>
    </form>
  );
};

const ViewHealthRecordsTab = () => {
  const { t, language } = useTeacherLanguage();
  const {
    getStudentHealthRecords,
    updateHealthRecord,
    deleteHealthRecord,
    loading: healthLoading,
  } = useHealthStore();
  const { students, fetchStudents, loading: studentsLoading } = useStudentsStore();

  const [formData, setFormData] = useState({
    student: null,
  });
  const [healthRecords, setHealthRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [studentSearchQuery, setStudentSearchQuery] = useState("");
  const [showStudentDropdown, setShowStudentDropdown] = useState(false);
  const [editRecord, setEditRecord] = useState(null);
  const dropdownRef = useRef(null);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowStudentDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const filteredStudents = students.filter(
    (student) =>
      student.fullname.toLowerCase().includes(studentSearchQuery.toLowerCase())
  );

  const selectStudent = (student) => {
    setStudentSearchQuery(student.fullname);
    setFormData({ ...formData, student });
    setShowStudentDropdown(false);
  };

  const handleSearchRecords = async () => {
    if (!formData.student) {
      alert(t("healthChooseThenSearch"));
      return;
    }
    setLoadingRecords(true);
    try {
      const records = await getStudentHealthRecords(formData.student._id);
      setHealthRecords(records || []);
    } catch (error) {
      console.error("Error fetching health records:", error);
      setHealthRecords([]);
    } finally {
      setLoadingRecords(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    await updateHealthRecord(editRecord._id, editRecord, t);
    setEditRecord(null);
    if (formData.student) {
      const records = await getStudentHealthRecords(formData.student._id);
      setHealthRecords(records || []);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm(t("healthDeleteConfirm"))) {
      await deleteHealthRecord(id, t);
      if (formData.student) {
        const records = await getStudentHealthRecords(formData.student._id);
        setHealthRecords(records || []);
      }
    }
  };

  const handleEdit = (record) => {
    setEditRecord({
      _id: record._id,
      date: record.date.substring(0, 10),
      condition: record.condition,
      treated: record.treated,
      note: record.note,
    });
  };

  return (
    <div dir={language === "ar" ? "rtl" : "ltr"}>
      <div className="mb-6 relative" ref={dropdownRef}>
        <label className="block text-sm font-semibold text-gray-700 mb-2">{t("healthChooseStudent")}</label>
        <div className="relative">
          <input
            type="text"
            placeholder={t("healthSearchStudent")}
            value={studentSearchQuery}
            onChange={(e) => {
              setStudentSearchQuery(e.target.value);
              setShowStudentDropdown(true);
              if (e.target.value === "") {
                setFormData({ ...formData, student: null });
                setHealthRecords([]);
              }
            }}
            onFocus={() => setShowStudentDropdown(true)}
            className="w-full border-2 border-gray-300 px-5 py-3 rounded-xl focus:ring-4 focus:ring-emerald-200 focus:border-emerald-500 transition-all text-lg pl-12"
          />
          <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
          {studentSearchQuery && (
            <button
              type="button"
              onClick={() => {
                setStudentSearchQuery("");
                setFormData({ ...formData, student: null });
                setHealthRecords([]);
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-red-500 transition-colors"
            >
              <FiXCircle size={20} />
            </button>
          )}
        </div>
        {showStudentDropdown && (
          <div className="absolute z-20 mt-2 w-full bg-white border border-gray-300 rounded-lg shadow-xl max-h-60 overflow-y-auto">
            {studentsLoading ? (
              <div className="p-4 text-center text-gray-500">{t("healthLoadingStudents")}</div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-4 text-center text-gray-500">{t("healthNoStudentsFound")}</div>
            ) : (
              filteredStudents.map((student) => (
                <div
                  key={student._id}
                  className="p-4 flex justify-between items-center hover:bg-emerald-50 cursor-pointer border-b border-gray-100 last:border-0"
                  onClick={() => selectStudent(student)}
                >
                  <div>
                    <div className="font-medium text-gray-800">{student.fullname}</div>
                    <div className="text-sm text-gray-500">
                      {t("healthClass")}: {student.class?.name || "N/A"}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
        {formData.student && (
          <div className="mt-2 text-sm text-green-600 flex items-center">
            <span className="font-medium">{t("healthSelectedStudent")}:</span>
            <span className="ml-2 bg-green-100 text-green-800 px-3 py-1 rounded-full">
              {formData.student.fullname}
            </span>
          </div>
        )}
      </div>

      <div className="flex justify-end mb-6">
        <button
          onClick={handleSearchRecords}
          disabled={loadingRecords || !formData.student}
          className={`bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl transition-all shadow-md ${
            loadingRecords || !formData.student ? "opacity-60 cursor-not-allowed" : "hover:shadow-lg"
          }`}
        >
          {loadingRecords ? t("healthSearching") : t("healthSearch")}
        </button>
      </div>

      {loadingRecords ? (
        <div className="text-center py-12 text-gray-500 text-lg">{t("healthLoadingRecords")}</div>
      ) : healthRecords.length === 0 ? (
        <div className="text-center py-12 text-gray-500 text-lg border-2 border-dashed border-gray-300 rounded-xl p-8">
          {formData.student
            ? t("healthNoRecordsForStudent")
            : t("healthChooseThenSearch")}
        </div>
      ) : (
        <div className="space-y-6 mt-6">
          {healthRecords.map((record) => (
            <div
              key={record._id}
              className="p-6 border border-gray-200 rounded-xl bg-gray-50 shadow-sm hover:shadow-lg transition-shadow"
            >
              {editRecord?._id === record._id ? (
                <form onSubmit={handleUpdate} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("healthDate")}</label>
                    <input
                      type="date"
                      value={editRecord.date}
                      onChange={(e) => setEditRecord({ ...editRecord, date: e.target.value })}
                      className="w-full border border-gray-300 px-3 py-2 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("healthCondition")}</label>
                    <input
                      type="text"
                      value={editRecord.condition}
                      onChange={(e) => setEditRecord({ ...editRecord, condition: e.target.value })}
                      className="w-full border border-gray-300 px-3 py-2 rounded-lg"
                    />
                  </div>
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      checked={editRecord.treated}
                      onChange={(e) => setEditRecord({ ...editRecord, treated: e.target.checked })}
                      className="h-4 w-4 text-emerald-600 focus:ring-emerald-500 border-gray-300 rounded"
                    />
                    <label className="ml-2 block text-sm text-gray-700">{t("healthTreated")}</label>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">{t("healthNote")}</label>
                    <textarea
                      value={editRecord.note}
                      onChange={(e) => setEditRecord({ ...editRecord, note: e.target.value })}
                      className="w-full border border-gray-300 px-3 py-2 rounded-lg"
                      rows={2}
                    />
                  </div>
                  <div className="flex space-x-3 pt-2">
                    <button
                      type="submit"
                      className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg font-medium text-sm"
                    >
                      {t("healthUpdate")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditRecord(null)}
                      className="bg-gray-400 hover:bg-gray-500 text-white px-4 py-2 rounded-lg font-medium text-sm"
                    >
                      {t("healthCancel")}
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                    <div>
                      <p className="text-sm font-medium text-gray-500">{t("healthDate")}</p>
                      <p className="font-semibold text-gray-900">
                        {new Date(record.date).toLocaleDateString(language === "ar" ? "ar" : language === "so" ? "so-SO" : "en-US")}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">{t("healthCondition")}</p>
                      <p className="font-semibold text-gray-900">{record.condition}</p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-500">{t("healthTreated")}</p>
                      <p
                        className={`font-semibold ${
                          record.treated ? "text-green-600" : "text-red-600"
                        }`}
                      >
                        {record.treated ? t("healthYes") : t("healthNo")}
                      </p>
                    </div>
                  </div>
                  {record.note && (
                    <div className="mb-4">
                      <p className="text-sm font-medium text-gray-500">{t("healthNote")}</p>
                      <p className="text-gray-700 mt-1 whitespace-pre-line">{record.note}</p>
                    </div>
                  )}
                  <div className="flex justify-end space-x-2 border-t pt-4">
                    <button
                      onClick={() => handleEdit(record)}
                      className="text-emerald-600 hover:text-emerald-800 p-2 rounded-full hover:bg-emerald-100 transition-colors"
                      title={t("healthEdit")}
                    >
                      <FiEdit2 size={20} />
                    </button>
                    <button
                      onClick={() => handleDelete(record._id)}
                      className="text-red-600 hover:text-red-800 p-2 rounded-full hover:bg-red-100 transition-colors"
                      title={t("healthDelete")}
                    >
                      <FiTrash2 size={20} />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HealthFile;
