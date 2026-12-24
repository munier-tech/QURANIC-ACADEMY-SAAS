import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiEdit2, FiTrash2, FiUserPlus, FiSearch, FiChevronDown, FiChevronUp,
  FiCheck, FiX, FiUsers, FiShield, FiPower,
} from 'react-icons/fi';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/authStore';
import { extractApiError, translateError } from '../../utils/saveToast';

const apiErr = (error, fallback) => {
  const { code, message } = extractApiError(error);
  return translateError(code, message || fallback);
};

const UPDATE_TOAST_ID = 'store-user-update';
const DELETE_TOAST_ID = 'store-user-delete';

const cardCls = 'rounded-2xl border border-emerald-200 bg-white shadow-sm shadow-emerald-900/10';
const labelCls = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-emerald-900';
const inputCls =
  'w-full rounded-xl border border-emerald-300 bg-emerald-50/40 px-3 py-2 text-sm font-medium text-emerald-950 outline-none transition hover:border-emerald-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/25';
const thCls = 'whitespace-nowrap px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-emerald-950';
const tdCls = 'px-4 py-3 text-sm font-medium text-emerald-900';

const ROLE_TONES = {
  admin: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
  super_admin: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
  school_owner: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
  teacher: 'bg-teal-100 text-teal-900 ring-teal-300',
  student: 'bg-amber-100 text-amber-900 ring-amber-300',
};

const GetAllUser = () => {
  const navigate = useNavigate();
  const {
    users, fetchAllUsers, updateUser, deleteUser, userLoading, user,
  } = useAuthStore();

  const [searchTerm, setSearchTerm] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editedUser, setEditedUser] = useState({ username: '', email: '', role: '' });
  const [savingId, setSavingId] = useState(null);       // row currently being saved
  const [togglingId, setTogglingId] = useState(null);   // row currently toggling galka
  const [sortConfig, setSortConfig] = useState({ key: 'username', direction: 'ascending' });

  useEffect(() => {
    fetchAllUsers();
  }, [fetchAllUsers]);

  const filteredUsers = useMemo(() => {
    const list = users || [];
    const q = searchTerm.trim().toLowerCase();
    return list
      .filter((u) => {
        if (!q) return true;
        return (
          (u.username || '').toLowerCase().includes(q) ||
          (u.email || '').toLowerCase().includes(q) ||
          (u.role || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const av = a[sortConfig.key] || '';
        const bv = b[sortConfig.key] || '';
        if (av < bv) return sortConfig.direction === 'ascending' ? -1 : 1;
        if (av > bv) return sortConfig.direction === 'ascending' ? 1 : -1;
        return 0;
      });
  }, [users, searchTerm, sortConfig]);

  const requestSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'ascending' ? 'descending' : 'ascending',
    }));
  };

  const startEdit = (u) => {
    setEditingId(u._id);
    setEditedUser({
      username: u.username || '',
      email: u.email || '',
      role: u.role || 'teacher',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditedUser({ username: '', email: '', role: '' });
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditedUser((prev) => ({ ...prev, [name]: value }));
  };

  const submitEdit = async () => {
    if (!editedUser.username.trim() || !editedUser.email.trim() || !editedUser.role) {
      toast.error('Please fill all fields');
      return;
    }
    if (savingId === editingId) return; // guard double-click

    setSavingId(editingId);
    toast.loading('Cusboonaysiinaya isticmaalaha...', { id: UPDATE_TOAST_ID });
    try {
      await updateUser(editingId, {
        username: editedUser.username.trim(),
        email: editedUser.email.trim(),
        role: editedUser.role,
      });
      toast.success('Isticmaalaha waa la cusboonaysiiyay', { id: UPDATE_TOAST_ID });
      cancelEdit();
      // Refresh so the table reflects the canonical record from the server
      await fetchAllUsers();
    } catch (err) {
      toast.error(apiErr(err, 'Cusboonaysiinta waa fashilantay'), { id: UPDATE_TOAST_ID });
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (userId) => {
    if (userId === user?._id) return;
    if (!window.confirm('Are you sure you want to delete this user?')) return;

    toast.loading('Tirtiraya isticmaalaha...', { id: DELETE_TOAST_ID });
    try {
      await deleteUser(userId);
      toast.success('Isticmaalaha waa la tirtiray', { id: DELETE_TOAST_ID });
      await fetchAllUsers();
    } catch (err) {
      toast.error(apiErr(err, 'Tirtiristu waa fashilantay'), { id: DELETE_TOAST_ID });
    }
  };

  // Galka = login access ON/OFF
  const toggleGalka = async (u) => {
    if (togglingId === u._id) return;
    setTogglingId(u._id);
    try {
      await updateUser(u._id, { isApproved: !u.isApproved });
      toast.success(!u.isApproved ? 'Galka waa la furay' : 'Galka waa la xidhay');
      await fetchAllUsers();
    } catch (err) {
      toast.error(apiErr(err, 'Beddelka galka waa fashilantay'));
    } finally {
      setTogglingId(null);
    }
  };

  const isAdminAccess = user?.role === 'admin' || user?.role === 'super_admin' || user?.role === 'school_owner';

  if (!isAdminAccess) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white p-6">
        <div className="mx-auto max-w-4xl rounded-2xl border border-rose-200 bg-rose-50 p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <FiShield className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-rose-900">Permission Denied</h3>
              <p className="mt-1 text-sm font-medium text-rose-800">
                You don't have permission to access this page.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-white to-white">
      <div className="mx-auto w-full max-w-7xl px-3 py-6 sm:px-6">

        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-lg shadow-emerald-700/30">
              <FiUsers className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-emerald-950">User Management</h1>
              <p className="text-sm font-medium text-emerald-800">Maamul isticmaalayaasha nidaamka</p>
            </div>
          </div>
          <button
            onClick={() => navigate('/signup')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-emerald-700 to-emerald-800 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-700/25 transition hover:from-emerald-800 hover:to-emerald-900"
          >
            <FiUserPlus className="h-4 w-4" />
            Add New User
          </button>
        </div>

        {/* Search */}
        <div className={`${cardCls} mb-5 p-4`}>
          <div className="relative">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" />
            <input
              type="text"
              placeholder="Search by username, email, or role..."
              className={`${inputCls} pl-10`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* Table */}
        <div className={`${cardCls} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="qa-table min-w-full divide-y divide-emerald-100">
              <thead className="bg-emerald-100/70">
                <tr>
                  {[
                    ['username', 'Username'],
                    ['email', 'Email'],
                    ['role', 'Role'],
                  ].map(([key, label]) => (
                    <th key={key} className={thCls}>
                      <button
                        type="button"
                        onClick={() => requestSort(key)}
                        className="inline-flex items-center gap-1 transition hover:text-emerald-700"
                      >
                        {label}
                        {sortConfig.key === key && (
                          sortConfig.direction === 'ascending'
                            ? <FiChevronUp className="h-3.5 w-3.5" />
                            : <FiChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </th>
                  ))}
                  <th className={thCls}>Galka</th>
                  <th className={`${thCls} text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-100 bg-white">
                {userLoading && filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-xs flex-col items-center gap-3">
                        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-300 border-t-emerald-700" />
                        <span className="text-sm font-medium text-emerald-900">Loading users...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                          <FiUsers className="h-7 w-7" />
                        </div>
                        <p className="text-sm font-medium text-emerald-900">No users found</p>
                      </div>
                    </td>
                  </tr>
                ) : filteredUsers.map((u) => {
                  const isEditing = editingId === u._id;
                  const isSelf = u._id === user?._id;
                  const isToggling = togglingId === u._id;
                  return (
                    <tr key={u._id} className="group transition hover:bg-emerald-50/70">
                      {/* Username */}
                      <td className={tdCls}>
                        {isEditing ? (
                          <input
                            type="text"
                            name="username"
                            value={editedUser.username}
                            onChange={handleEditChange}
                            className={inputCls}
                          />
                        ) : (
                          <span className="font-semibold text-emerald-950">{u.username || '—'}</span>
                        )}
                      </td>

                      {/* Email */}
                      <td className={tdCls}>
                        {isEditing ? (
                          <input
                            type="email"
                            name="email"
                            value={editedUser.email}
                            onChange={handleEditChange}
                            className={inputCls}
                          />
                        ) : (
                          <span className="text-emerald-800">{u.email || '—'}</span>
                        )}
                      </td>

                      {/* Role */}
                      <td className={tdCls}>
                        {isEditing ? (
                          <select
                            name="role"
                            value={editedUser.role}
                            onChange={handleEditChange}
                            className={inputCls}
                          >
                                                        <option value="teacher">Teacher</option>
                            <option value="student">Student</option>
                            <option value="manager">Manager</option>
                            <option value="maamule">Maamule</option>
                          </select>
                        ) : (
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold capitalize ring-1 ${ROLE_TONES[u.role] || 'bg-emerald-100 text-emerald-900 ring-emerald-300'}`}>
                            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
                            {({ super_admin: 'Admin', school_owner: 'Admin', admin: 'Admin', teacher: 'Teacher' }[u.role] || u.role || '—')}
                          </span>
                        )}
                      </td>

                      {/* Galka (login ON/OFF) */}
                      <td className={tdCls}>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleGalka(u)}
                            disabled={isToggling || isEditing || isSelf}
                            aria-pressed={!!u.isApproved}
                            title={u.isApproved ? 'Galka wuu furan yahay — guji si aad u xidho' : 'Galka wuu xiran yahay — guji si aad u furto'}
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 transition-colors ${
                              u.isApproved
                                ? 'border-emerald-600 bg-emerald-600'
                                : 'border-emerald-300 bg-emerald-100'
                            } disabled:cursor-not-allowed disabled:opacity-60`}
                          >
                            <span
                              className={`inline-block h-4 w-4 rounded-full bg-white shadow ring-0 ring-white transition-transform ${
                                u.isApproved ? 'translate-x-5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                          <span className={`text-xs font-bold uppercase tracking-wide ${
                            u.isApproved ? 'text-emerald-800' : 'text-rose-700'
                          }`}>
                            {u.isApproved ? 'On' : 'Off'}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right">
                        {isEditing ? (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={submitEdit}
                              disabled={savingId === u._id}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300 transition hover:bg-emerald-200 disabled:opacity-60"
                            >
                              <FiCheck className="h-3.5 w-3.5" /> Save
                            </button>
                            <button
                              onClick={cancelEdit}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200 transition hover:bg-emerald-100"
                            >
                              <FiX className="h-3.5 w-3.5" /> Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => startEdit(u)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300 transition hover:bg-emerald-200"
                            >
                              <FiEdit2 className="h-3.5 w-3.5" /> Edit
                            </button>
                            <button
                              onClick={() => handleDelete(u._id)}
                              disabled={isSelf}
                              title={isSelf ? 'Ma tirtiri kartid isticmaalahaaga' : undefined}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800 ring-1 ring-rose-300 transition hover:bg-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <FiTrash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GetAllUser;