import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import notificationService from '../services/notificationService';


export const chargerCompteur = createAsyncThunk('notifications/chargerCompteur', () => notificationService.countNonLues());

// Types qui attendent une action de la personne : seuls ceux-là sont comptés sur la cloche
export const TYPES_A_TRAITER = new Set([
  'BON_AFFECTE', 'BON_A_VALIDER', 'BON_REFUSE', 'EN_RETARD', 'DUREE_DEPASSEE', 'DEMANDE_REMISE_EN_SERVICE',
  'BON_ATTENTE_REMISE_EN_SERVICE', 'CONFLIT_PLANNING', 'ACHAT_VALIDATION', 'METROLOGIE_ECHEANCE', 'MATERIOVIGILANCE_RETARD',
]);
export const estATraiter = (n) => TYPES_A_TRAITER.has(n?.type) || /^SLA/.test(n?.type || '');

export const chargerATraiter = createAsyncThunk('notifications/chargerATraiter', async () => {
  const page = await notificationService.getAll(0, 100);
  return (page?.content ?? []).filter(estATraiter);
});

export const chargerNotifications = createAsyncThunk('notifications/chargerListe', async () => {
  const page = await notificationService.getAll(0, 20);
  return page?.content ?? [];
});

export const marquerLue = createAsyncThunk('notifications/marquerLue', async (id) => {
  await notificationService.marquerLue(id);
  return id;
});

export const marquerToutesLues = createAsyncThunk('notifications/marquerToutesLues', async () => {
  await notificationService.marquerToutesLues();
});

const initialState = { count: 0, liste: [], chargement: false, aTraiter: [] };

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState,
  reducers: {
    viderNotifications: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(chargerCompteur.fulfilled, (state, action) => { state.count = Number(action.payload) || 0; })
      .addCase(chargerATraiter.fulfilled, (state, action) => { state.aTraiter = action.payload; })
      .addCase(chargerNotifications.pending, (state) => { state.chargement = true; })
      .addCase(chargerNotifications.fulfilled, (state, action) => { state.liste = action.payload; state.chargement = false; })
      .addCase(chargerNotifications.rejected, (state) => { state.chargement = false; })
      .addCase(marquerLue.fulfilled, (state, action) => {
        state.liste = state.liste.filter((n) => n.id !== action.payload);
        state.aTraiter = state.aTraiter.filter((n) => n.id !== action.payload);
        state.count = Math.max(0, state.count - 1);
      })
      .addCase(marquerToutesLues.fulfilled, (state) => { state.liste = []; state.aTraiter = []; state.count = 0; });
  },
});

export const { viderNotifications } = notificationsSlice.actions;

export const selectNotifCount = (s) => s.notifications.count;
export const selectNotifications = (s) => s.notifications.liste;
export const selectNotifChargement = (s) => s.notifications.chargement;
export const selectNotifATraiter = (s) => s.notifications.aTraiter;

export default notificationsSlice.reducer;
