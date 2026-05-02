import axios from 'axios';

const API_BASE_URL = '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

export const scenarioApi = {
  getAll: () => apiClient.get('/scenarios'),
  getById: (id) => apiClient.get(`/scenarios/${id}`),
  getTree: (id) => apiClient.get(`/scenarios/${id}/tree`),
  create: (data) => apiClient.post('/scenarios', data),
  delete: (id) => apiClient.delete(`/scenarios/${id}`)
};

export const pathApi = {
  getByScenarioId: (scenarioId) => apiClient.get(`/paths/scenario/${scenarioId}`),
  getById: (id) => apiClient.get(`/paths/${id}`),
  create: (data) => apiClient.post('/paths', data),
  compare: (scenarioId) => apiClient.get(`/paths/compare/${scenarioId}`),
  delete: (id) => apiClient.delete(`/paths/${id}`)
};

export default apiClient;
