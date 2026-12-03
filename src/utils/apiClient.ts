import axios, { AxiosRequestConfig, AxiosHeaders } from 'axios';

const apiClient = axios.create({ timeout: 10000 });

apiClient.interceptors.request.use(config => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('_authing_token');
    if (token) {
      if (!config.headers) {
        config.headers = new AxiosHeaders();
      }
      if (config.headers instanceof AxiosHeaders) {
        config.headers.set('Authorization', `Bearer ${token}`);
      } else {
        (config.headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
      }
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  error => Promise.reject(error)
);

export function request<T = unknown>(config: AxiosRequestConfig): Promise<T> {
  return apiClient({
    baseURL: config.baseURL || process.env.NEXT_PUBLIC_API_BASE_URL,
    ...config
  }).then(res => res.data);
}
