import axios from 'axios';
import { mockApi } from './demo/mockApi.js';

/**
 * 데모 모드(기본값): 서버 없이 브라우저 안의 가짜 서버(src/demo/mockApi.js)가 응답한다.
 *   → GitHub Pages 배포용. 데이터는 이 브라우저(IndexedDB)에만 저장된다.
 * 서버 모드: VITE_DEMO=false 로 빌드하면 실제 Express 서버(server/)를 호출한다.
 *   개발: Vite proxy → /api, 배포: VITE_API_URL
 */
export const IS_DEMO = import.meta.env.VITE_DEMO !== 'false';

const api = IS_DEMO
  ? mockApi
  : axios.create({ baseURL: import.meta.env.VITE_API_URL || '' });

export default api;
