async function request(path, options = {}) {
  let response;
  try { response = await fetch(`/api${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } }); }
  catch { throw new Error('Unable to reach the server. Check your connection and try again.'); }
  if (response.status === 204) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.message || 'Something went wrong. Please try again.');
  return result.data;
}
export const notesApi = { list: query => request(`/notes?${query}`), stats: () => request('/notes/stats'), create: data => request('/notes', { method: 'POST', body: JSON.stringify(data) }), update: (id, data) => request(`/notes/${id}`, { method: 'PUT', body: JSON.stringify(data) }), favorite: (id, value) => request(`/notes/${id}/favorite`, { method: 'PATCH', body: JSON.stringify({ is_favorite: value }) }), remove: id => request(`/notes/${id}`, { method: 'DELETE' }) };
