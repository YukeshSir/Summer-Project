import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL, // must match your Express mount
});

// Attach the JWT (if present) to every outgoing request, and let the browser
// set the Content-Type itself for file uploads (FormData needs a multipart boundary).
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  } else if (config.data !== undefined && !config.headers["Content-Type"]) {
    config.headers["Content-Type"] = "application/json";
  }
  return config;
});

export default api;