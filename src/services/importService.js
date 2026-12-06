import api from './api';

const importService = {
  async verifier(type, lignes) {
    const { data } = await api.post(`/import/${type}/verifier`, lignes);
    return data;
  },

  async executer(type, lignes) {
    const { data } = await api.post(`/import/${type}/executer`, lignes);
    return data;
  },
};

export default importService;
