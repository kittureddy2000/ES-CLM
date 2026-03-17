import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

function getCsrfToken(): string {
  const match = document.cookie.match(/csrftoken=([^;]+)/);
  return match ? match[1] : '';
}

export const apiClient = axios.create({
  baseURL: `${API_BASE}/api/`,
  withCredentials: true,
});

// Attach CSRF token and handle Content-Type automatically
apiClient.interceptors.request.use((config) => {
  // CSRF token for mutating requests
  if (config.method && ['post', 'put', 'patch', 'delete'].includes(config.method)) {
    config.headers['X-CSRFToken'] = getCsrfToken();
  }

  // Let browser set Content-Type for FormData (includes boundary), default to JSON otherwise
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  } else if (!config.headers['Content-Type']) {
    config.headers['Content-Type'] = 'application/json';
  }

  return config;
});

// Ensure CSRF cookie is set on app load
export async function initCsrf(): Promise<void> {
  try {
    await axios.get(`${API_BASE}/api/csrf/`, { withCredentials: true });
  } catch {
    // Non-critical — CSRF cookie may already exist from admin login
  }
}
