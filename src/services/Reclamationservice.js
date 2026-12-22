import api from './api';

const reclamationService = {
  async getAll(page = 0, size = 100) {
    const { data } = await api.get('/reclamation', { params: { page, size } });
    return data;
  },

  async getById(id) {
    const { data } = await api.get(`/reclamation/${id}`);
    return data;
  },

  async create(reclamation) {
    const { data } = await api.post('/reclamation', reclamation);
    return data;
  },

  async update(id, reclamation) {
    const { data } = await api.put(`/reclamation/${id}`, reclamation);
    return data;
  },

  async remove(id) {
    await api.delete(`/reclamation/${id}`);
  },

  async getWithBonMaintenance(id) {
    const { data } = await api.get(`/reclamation/${id}/details`);
    return data;
  },

  async getDashboard() {
    const { data } = await api.get('/reclamation/dashboard');
    return data;
  },

  async valider(id, payload) {
    const { data } = await api.patch(`/reclamation/${id}/valider`, payload);
    return data;
  },

  async rejeter(id, payload) {
    const { data } = await api.patch(`/reclamation/${id}/rejeter`, payload);
    return data;
  },

  async affecter(id, corps) {
    const { data } = await api.patch(`/reclamation/${id}/affecter`, corps);
    return data;
  },

  // Réclamations automatiques (file « À valider ») : corps { ids, motif, auteurId, auteurNom }
  async validerLot(corps) {
    const { data } = await api.patch('/reclamation/lot/valider', corps);
    return data;
  },

  async rejeterLot(corps) {
    const { data } = await api.patch('/reclamation/lot/rejeter', corps);
    return data;
  },

  /** Technicien conseillé (affectation automatique) : { mode, choix: { personnelId, nom, raisons, raisonRefus } } */
  async technicienConseille(id) {
    const { data } = await api.get(`/reclamation/${id}/technicien-conseille`);
    return data;
  },

  async nombreAValider() {
    const { data } = await api.get('/reclamation/a-valider/nombre');
    return data?.nombre ?? 0;
  },

  async prendreEnCharge(id, corps = {}) {
    const { data } = await api.patch(`/reclamation/${id}/prendre-en-charge`, corps);
    return data;
  },

  async resoudre(id, corps = {}) {
    const { data } = await api.patch(`/reclamation/${id}/resoudre`, corps);
    return data;
  },

  async cloturer(id, corps = {}) {
    const { data } = await api.patch(`/reclamation/${id}/cloturer`, corps);
    return data;
  },

  async rouvrir(id, corps) {
    const { data } = await api.patch(`/reclamation/${id}/rouvrir`, corps);
    return data;
  },

  async annuler(id, corps) {
    const { data } = await api.patch(`/reclamation/${id}/annuler`, corps);
    return data;
  },

  async annulerParDemandeur(id, corps) {
    const { data } = await api.patch(`/reclamation/${id}/annuler-par-demandeur`, corps);
    return data;
  },

  async checklist(lotArticleImmobilistationId) {
    const { data } = await api.get('/reclamation/checklist', { params: { lotArticleImmobilistationId } });
    return data;
  },

  async checklists() {
    const { data } = await api.get('/reclamation/checklists');
    return data;
  },

  async enregistrerChecklist(famille, familleNom, questions) {
    const { data } = await api.put(`/reclamation/checklists/${famille}`, { familleNom, questions });
    return data;
  },

  async historique(id) {
    const { data } = await api.get(`/reclamation/${id}/historique`);
    return data;
  },

  async cubixEtat() {
    const { data } = await api.get('/reclamation/cubix/etat');
    return data;
  },

  async cubixSynchroniser() {
    const { data } = await api.post('/reclamation/cubix/synchroniser');
    return data;
  },
};

export default reclamationService;