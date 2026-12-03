import axios from "axios";

// Managed by `start_dev` — the active line between the markers is rewritten.
// `start_dev` writes the current Cloudflare backend tunnel URL.
// `start_dev cp` writes the production deployment URL.
// >>> start_dev api base (managed) >>>
export const base_url = "https://timeerp.duckdns.org";
// <<< start_dev api base (managed) <<<


const api = axios.create({
  baseURL: base_url,
  // withCredentials: true,
});

// ✅ Add the JWT token to every request if it exists
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `JWT ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
