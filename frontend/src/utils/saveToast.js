/**
 * Small helper so every "save" action shows a loading toast while the record is
 * being formed, then hands over to the success/error toast that already exists.
 *
 * Rules it keeps:
 *  - every action gets its OWN toast id, so a loader can never replace another
 *    action's success/error toast (and vice versa);
 *  - the loader is always cleared before the existing toast fires;
 *  - it never throws, so adding it can't break an existing try/catch.
 */

/**
 * react-hot-toast flavour (default everywhere in this app).
 * `toast` is passed in so callers keep using their existing import.
 */

const ERROR_TRANSLATIONS = {
  en: {
    error_student_inactive: 'Student is deactivated and cannot be selected.',
    error_student_already_exists: 'Student already exists in this record.',
    error_not_found: 'Record not found.',
    error_forbidden: 'You are not authorized to perform this action.',
    error_conflict: 'This record conflicts with existing data.',
    error_bad_request: 'Invalid request. Please check your input.',
    error_validation_error: 'Validation failed. Please correct the highlighted fields.',
    error_unauthorized: 'You are not logged in. Please sign in again.',
    error_network_error: 'Network error. Please check your connection and try again.',
    error_server_error: 'Server error. Please try again later.',
    error_unknown: 'An unexpected error occurred.',
    loading: 'Saving…',
  },
  so: {
    error_student_inactive: 'Ardayga ka baxday oo lama samayn karin.',
    error_student_already_exists: 'Ardayga waa la helay diiwaanka.',
    error_not_found: 'Waran lama helin.',
    error_forbidden: 'Ma ahaadin oggolaansho inaad samaysato.',
    error_conflict: 'Waran la xiriirta ayaa ka qaldan yahay.',
    error_bad_request: 'Taabto miisaan ah. Fadlan khaladkaaga ka dhigi.',
    error_validation_error: 'Tahaynti lama filnay. Fadlan sameeyaha loo saamee.',
    error_unauthorized: 'Ma la wadin doonin. Fadlan gali u yeesha.',
    error_network_error: 'Khaladka tartaanka. Fadlan xidhna tartaankaaga iyo isticmaala.',
    error_server_error: 'Khaladka servery. Fadlan markale.',
    error_unknown: 'Khalad caqabad ayaa dhacay.',
    loading: 'Keydinaya…',
  },
};

// Maps backend error codes to translation keys in ERROR_TRANSLATIONS.
const ERROR_CODE_TO_KEY = {
  STUDENT_ALREADY_EXISTS: 'error_student_already_exists',
  STUDENT_INACTIVE: 'error_student_inactive',
  NOT_FOUND: 'error_not_found',
  forbidden: 'error_forbidden',
  conflict: 'error_conflict',
  bad_request: 'error_bad_request',
  validation_error: 'error_validation_error',
  unauthorized: 'error_unauthorized',
  network_error: 'error_network_error',
  server_error: 'error_server_error',
};

// Extract { code, message } from either API shape:
//   v1 platform: { error: { code, message } }
//   legacy Node: { code, message }             (code at top level)
// Never returns Axios' "Request failed with status code NNN".
const extractApiError = (err) => {
  const data = err?.response?.data;
  if (!data || typeof data !== 'object') return { code: null, message: null };
  if (data.error && typeof data.error === 'object') {
    return { code: data.error.code ?? null, message: data.error.message ?? null };
  }
  if (data.code || data.message) return { code: data.code ?? null, message: data.message ?? null };
  return { code: null, message: null };
};

const translateError = (code, defaultMsg) => {
  try {
    // Read from both language storage keys so the toast always reflects the
    // currently selected language, regardless of which language subsystem
    // (TeacherLanguageContext 'ui-language' or langStore 'qa-lang') was used
    // to switch it.
    const lang = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('ui-language') || localStorage.getItem('qa-lang') || 'en')
      : null;
    const dict = ERROR_TRANSLATIONS[lang] ?? ERROR_TRANSLATIONS.en;
    const key = ERROR_CODE_TO_KEY[code] || `error_${code.toLowerCase()}`;
    if (dict && dict[key]) return dict[key];
  } catch { /* ignore */ }
  return defaultMsg;
};

const translateLoading = () => {
  try {
    const lang = typeof localStorage !== 'undefined'
      ? (localStorage.getItem('ui-language') || localStorage.getItem('qa-lang') || 'en')
      : null;
    const dict = ERROR_TRANSLATIONS[lang] ?? ERROR_TRANSLATIONS.en;
    if (dict && dict.loading) return dict.loading;
  } catch { /* ignore */ }
  return ERROR_TRANSLATIONS.en.loading;
};

export { extractApiError, translateError };
export const withSaveToast = async (toast, { id, loading, success, error }, fn) => {
  const tid = id || undefined;
  try {
    toast.loading(loading || translateLoading(), tid ? { id: tid } : undefined);
  } catch {
    // A toast failure must never stop the save itself
  }

  try {
    const result = await fn();

    // Keep the spinner up only when the store explicitly reports failure
    const failed = result && typeof result === 'object' && result.success === false;
    if (failed && typeof error === 'function') {
      await Promise.resolve(error(result)).catch(() => {});
    } else if (success) {
      try {
        toast.success(typeof success === 'function' ? success(result) : success, tid ? { id: tid } : undefined);
      } catch {
        /* ignore */
      }
    }

    return result;
    } catch (err) {
    if (typeof error === 'function') {
      await Promise.resolve(error(err)).catch(() => {});
    } else {
      try {
        const { code: backendCode, message: backendMsg } = extractApiError(err);
        let msg;
        if (backendCode) {
          msg = translateError(backendCode, backendMsg || '');
        } else if (!err?.response) {
          // Network error (no response received)
          msg = translateError('network_error', 'Network error. Please check your connection and try again.');
        } else if (err.response.status >= 500) {
          msg = translateError('server_error', 'Server error. Please try again later.');
        } else if (err.response.status === 401) {
          msg = translateError('unauthorized', 'Session expired. Please log in again.');
        } else if (err.response.status === 403) {
          msg = translateError('forbidden', 'You are not authorized to perform this action.');
        } else if (err.response.status === 409) {
          msg = translateError('conflict', 'This record conflicts with existing data.');
        } else {
          msg = backendMsg || translateError('bad_request', 'Invalid request. Please check your input.');
        }
        toast.error(msg || 'An error occurred');
        if (import.meta.env.DEV) {
          console.error('[saveToast] Error detail:', err);
        }
      } catch {
        /* ignore */
      }
    }
    return { success: false, error: err?.message || String(err || ''), thrown: err };
  } finally {
    // The loading toast is replaced by the outcome above; this is a safety net
    // for paths that return without any toast.
    try {
      if (tid && typeof toast.dismiss === 'function') toast.dismiss(tid);
    } catch {
      /* ignore */
    }
  }
};

/**
 * react-toastify flavour. Note the API difference: there is no `id` option,
 * it is `{ toastId }`, and a success/error toast with the same `toastId`
 * replaces an existing loading toast of that id automatically.
 */
export const withNotifyToast = async (toast, { id, loading, success, error }, fn) => {
  const toastId = id || undefined;
  try {
    toast.loading(loading || translateLoading(), { toastId });
  } catch {
    /* ignore */
  }

  try {
    const result = await fn();
    const failed = result && typeof result === 'object' && result.success === false;

    if (failed && typeof error === 'function') {
      await Promise.resolve(error(result)).catch(() => {});
    } else if (success) {
      try {
        toast.success(typeof success === 'function' ? success(result) : success, { toastId });
      } catch {
        /* ignore */
      }
    }
    return result;
    } catch (err) {
    if (typeof error === 'function') {
      await Promise.resolve(error(err)).catch(() => {});
    } else {
      try {
        const { code: backendCode, message: backendMsg } = extractApiError(err);
        let msg;
        if (backendCode) {
          msg = translateError(backendCode, backendMsg || '');
        } else if (!err?.response) {
          msg = translateError('network_error', 'Network error. Please check your connection and try again.');
        } else if (err.response.status >= 500) {
          msg = translateError('server_error', 'Server error. Please try again later.');
        } else if (err.response.status === 401) {
          msg = translateError('unauthorized', 'Session expired. Please log in again.');
        } else if (err.response.status === 403) {
          msg = translateError('forbidden', 'You are not authorized to perform this action.');
        } else if (err.response.status === 409) {
          msg = translateError('conflict', 'This record conflicts with existing data.');
        } else {
          msg = backendMsg || translateError('bad_request', 'Invalid request. Please check your input.');
        }
        toast.error(msg || 'An error occurred', { toastId });
        if (import.meta.env.DEV) {
          console.error('[withNotifyToast] Error detail:', err);
        }
      } catch {
        /* ignore */
      }
    }
    return { success: false, error: err?.message || String(err || ''), thrown: err };
  } finally {
    try {
      if (toastId && typeof toast.dismiss === 'function') toast.dismiss(toastId);
    } catch {
      /* ignore */
    }
  }
};
