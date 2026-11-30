import api from './api';

const vehiculeControleService = {
  async getAll(vehiculeId) {
    const { data } = await api.get('/vehicule-controles', { params: vehiculeId ? { vehiculeId } : {} });
    return data;
  },

  async getById(id) {
    const { data } = await api.get(`/vehicule-controles/${id}`);
    return data;
  },

  async getByMission(missionId) {
    const { data } = await api.get(`/vehicule-controles/mission/${missionId}`);
    return data;
  },

  async controleDuJour(vehiculeId) {
    const { data, status } = await api.get(`/vehicule-controles/vehicule/${vehiculeId}/aujourdhui`);
    return status === 204 ? null : data || null;
  },

  async create(payload) {
    const { data } = await api.post('/vehicule-controles', payload);
    return data;
  },
};

export default vehiculeControleService;
