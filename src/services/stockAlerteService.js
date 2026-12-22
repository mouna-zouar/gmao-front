import api from './api';

const stockAlerteService = {
  async synthese(forcer = false) {
    const { data } = await api.get('/stock/alertes', { params: forcer ? { forcer: true } : undefined });
    return data;
  },
  async compter() {
    const { data } = await api.get('/stock/alertes/compte');
    return data;
  },
  async reglages() {
    const { data } = await api.get('/stock/alertes/reglages');
    return data;
  },
  async enregistrerReglages(r) {
    const { data } = await api.put('/stock/alertes/reglages', r);
    return data;
  },
  async suivre(prestataireArticlesId, corps) {
    const { data } = await api.put(`/stock/alertes/suivis/${prestataireArticlesId}`, corps);
    return data;
  },
  async nePlusSuivre(prestataireArticlesId) {
    const { data } = await api.delete(`/stock/alertes/suivis/${prestataireArticlesId}`);
    return data;
  },
};

export default stockAlerteService;
