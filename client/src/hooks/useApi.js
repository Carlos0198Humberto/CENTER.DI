import { useState, useCallback } from 'react';
import { API } from '../context/AuthContext';
import toast from 'react-hot-toast';

/**
 * Hook genérico para llamadas a la API con estado de carga y error.
 * Uso: const { data, loading, execute } = useApi();
 */
export function useApi(initialData = null) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const execute = useCallback(async (method, url, payload = null, options = {}) => {
    setLoading(true);
    setError(null);
    try {
      const config = {};
      if (payload instanceof FormData) {
        config.headers = { 'Content-Type': 'multipart/form-data' };
      }
      const res = await API[method](url, payload, config);
      setData(res.data);
      if (options.successMsg) toast.success(options.successMsg);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Ocurrió un error. Intenta de nuevo.';
      setError(msg);
      if (!options.silent) toast.error(msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const get = useCallback((url, params) =>
    execute('get', url, null, params), [execute]);

  const post = useCallback((url, body, opts) =>
    execute('post', url, body, opts || {}), [execute]);

  const put = useCallback((url, body, opts) =>
    execute('put', url, body, opts || {}), [execute]);

  const del = useCallback((url, opts) =>
    execute('delete', url, null, opts || {}), [execute]);

  return { data, loading, error, execute, get, post, put, del, setData };
}

// Fetch directo sin estado (para uso puntual)
export const api = {
  get: (url, params) => API.get(url, { params }).then(r => r.data),
  post: (url, body) => API.post(url, body).then(r => r.data),
  put: (url, body) => API.put(url, body).then(r => r.data),
  delete: (url) => API.delete(url).then(r => r.data),
  upload: (url, formData) => API.post(url, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }).then(r => r.data),
};
