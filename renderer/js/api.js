/**
 * api.js — Thin wrapper around the Laravel API.
 * All methods return { success, data } or throw on network error.
 */
const API = (() => {
  let _base = 'http://localhost:8000/api/v1';
  let _key  = '';

  function init(base, key) {
    _base = base.replace(/\/$/, '');
    _key  = key || '';
  }

  async function request(method, path, body = null, isFormData = false) {
    const headers = {};
    if (_key) headers['X-API-Key'] = _key;
    if (!isFormData && body) headers['Content-Type'] = 'application/json';

    const opts = { method, headers };
    if (body) opts.body = isFormData ? body : JSON.stringify(body);

    const res = await fetch(`${_base}${path}`, opts);
    const json = await res.json();

    if (!res.ok) {
      throw new Error(json.message || `HTTP ${res.status}`);
    }
    return json;
  }

  return {
    init,

    // Sessions
    createSession: (data)      => request('POST', '/sessions', data),
    getSession:    (id)        => request('GET',  `/sessions/${id}`),
    completeSession:(id)       => request('POST', `/sessions/${id}/complete`),

    // Photos
    uploadPhoto: (sessionId, blob, shotNumber, isCollage = false) => {
      const fd = new FormData();
      fd.append('photo',       blob, isCollage ? 'collage.jpg' : `shot_${shotNumber}.jpg`);
      fd.append('shot_number', shotNumber);
      fd.append('is_collage',  isCollage ? '1' : '0');
      return request('POST', `/sessions/${sessionId}/photos`, fd, true);
    },

    // Payments
    createPayment:  (id, data) => request('POST', `/sessions/${id}/payment`, data),
    confirmPayment: (id, meta) => request('POST', `/sessions/${id}/payment/confirm`, { metadata: meta }),
    getPayment:     (id)       => request('GET',  `/sessions/${id}/payment`),
  };
})();
