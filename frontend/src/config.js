// En desarrollo: VITE_API_URL no definida → usa el proxy de Vite ('/api')
// En producción: VITE_API_URL = URL del backend en Railway
export const API_BASE = import.meta.env.VITE_API_URL ?? "/api";
