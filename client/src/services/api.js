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
  delete: (id) => apiClient.delete(`/paths/${id}`),
  checkResources: (resources, nodeCosts) => apiClient.post('/paths/check-resources', { resources, node_costs: nodeCosts }),
  triggerEvent: (level, resources) => apiClient.post('/paths/trigger-event', { level, resources }),
  calculateFinal: (pathData) => apiClient.post('/paths/calculate-final', pathData)
};

export const eventApi = {
  getAll: (filters) => apiClient.get('/events', { params: filters }),
  getById: (id) => apiClient.get(`/events/${id}`),
  create: (data) => apiClient.post('/events', data),
  update: (id, data) => apiClient.put(`/events/${id}`, data),
  delete: (id) => apiClient.delete(`/events/${id}`),
  batchCreate: (events) => apiClient.post('/events/batch', events)
};

export const gameApi = {
  start: (scenarioId, maxTurn) => apiClient.post('/game/start', { scenario_id: scenarioId, max_turn: maxTurn }),
  getSession: (sessionId) => apiClient.get(`/game/session/${sessionId}`),
  getLatest: (scenarioId) => apiClient.get(`/game/latest/${scenarioId}`),
  advance: (sessionId, nodeId) => apiClient.post('/game/advance', { session_id: sessionId, node_id: nodeId }),
  checkUnlock: (sessionId, nodeId) => apiClient.post('/game/check-unlock', { session_id: sessionId, node_id: nodeId }),
  complete: (sessionId, pathId) => apiClient.post('/game/complete', { session_id: sessionId, path_id: pathId }),
  getStrategyAnalysis: (sessionId) => apiClient.get(`/game/strategy-analysis/${sessionId}`),
  getStateDisplay: (sessionId) => apiClient.get(`/game/state-display/${sessionId}`),
  canUndo: (sessionId) => apiClient.get(`/game/can-undo/${sessionId}`),
  undo: (sessionId) => apiClient.post('/game/undo', { session_id: sessionId }),
  deleteSession: (sessionId) => apiClient.delete(`/game/session/${sessionId}`)
};

export const leaderboardApi = {
  get: (scenarioId, sortBy, limit) => apiClient.get(`/leaderboard/${scenarioId}`, { params: { sort_by: sortBy, limit } }),
  getSummary: (scenarioId) => apiClient.get(`/leaderboard/${scenarioId}/summary`),
  getOutcomes: (scenarioId) => apiClient.get(`/leaderboard/${scenarioId}/outcomes`),
  getOutcomeTypes: () => apiClient.get('/leaderboard/outcome-types'),
  getStrategyTypes: () => apiClient.get('/leaderboard/strategy-types')
};

export default apiClient;
