import axios from 'axios';

// 개발: Vite proxy → /api
// 배포: VITE_API_URL (Render 서버 주소)
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
});

export default api;
