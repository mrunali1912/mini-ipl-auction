import axios from 'axios';
// VITE_API_URL must be the deployed/local backend API root, e.g. https://api.example.com/api.
// Keep localhost only as a development fallback; Vite values are embedded at build time.
const baseURL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
const api = axios.create({ baseURL, timeout: 20000, headers: { 'Content-Type': 'application/json' } });
api.interceptors.response.use(response => response, error => {
  if (!error.response) error.message = `Cannot reach auction API at ${baseURL}. Check VITE_API_URL and that the backend is running.`;
  return Promise.reject(error);
});
export default api;
