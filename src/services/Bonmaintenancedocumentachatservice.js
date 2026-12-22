import api from './api';

const bonMaintenanceDocumentAchatService = {
  async getAll() {
    const { data } = await api.get('/bon-maintenance-document-achat');
    return data;
  },

  async findByBonMaintenanceId(bonMaintenanceId) {
    const { data } = await api.get(`/bon-maintenance-document-achat/bon-maintenance/${bonMaintenanceId}`);
    return data;
  },

  async getById(id) {
    const { data } = await api.get(`/bon-maintenance-document-achat/${id}`);
    return data;
  },

  async create(payload) {
    const { data } = await api.post('/bon-maintenance-document-achat', payload);
    return data;
  },

  async demander(payload) {
    const { data } = await api.post('/bon-maintenance-document-achat/demander', payload);
    return data;
  },

  async commander(payload) {
    const { data } = await api.post('/bon-maintenance-document-achat/commander', payload);
    return data;
  },

  async transfererCubix(pieceId, personnel = {}) {
    try {
      const { data } = await api.post(`/piece-editor/${pieceId}/transferer-cubix`, {
        personnelId: personnel.id ?? null, personnelNom: personnel.nom ?? null,
      });
      return data;
    } catch (e) {
      return e?.response?.data?.message ? e.response.data : { succes: false, message: null };
    }
  },

  async accepter(pieceId, personnel = {}) {
    try {
      const { data } = await api.post(`/piece-editor/${pieceId}/accepter`, {
        personnelId: personnel.id ?? null, personnelNom: personnel.nom ?? null,
      });
      return data;
    } catch (e) {
      return e?.response?.data?.message ? e.response.data : { succes: false, message: null };
    }
  },

  async piece(pieceId) {
    const { data } = await api.get(`/piece-editor/${pieceId}`);
    return data;
  },

  async lignesPiece(pieceId) {
    const { data } = await api.get(`/piece-editor/${pieceId}/lignes`);
    return data;
  },

  async workflow(pieceId, action, corps = {}) {
    const { data } = await api.post(`/piece-editor/${pieceId}/workflow/${action}`, corps);
    return data;
  },

  async remove(id) {
    await api.delete(`/bon-maintenance-document-achat/${id}`);
  },
};

export default bonMaintenanceDocumentAchatService;