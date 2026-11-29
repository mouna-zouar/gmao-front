import { prioriteLabel } from '../../../constants/Priorite';
import { libelleTypeEntretien } from '../../../constants/FicheIntervention';
import { t, locale } from '../../../i18n';
import { STATUTS } from '../../../constants/statuts';

const ETAT_LABELS = Object.fromEntries(Object.entries(STATUTS.bon).map(([k, v]) => [k, v.libelle]));

const NIVEAU_LABELS = { 1: 'Faible', 2: 'Moyenne', 3: 'Élevée' };

export function etatLabel(etat) { return etat == null ? '—' : ETAT_LABELS[etat] ?? t('État {n}', { n: etat }); }

export function niveauLabel(niveau) { return niveau == null ? '—' : NIVEAU_LABELS[niveau] ?? t('Niveau {n}', { n: niveau }); }

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export const EXCEL_ALL_FIELDS = [
  { key: 'num',                   label: 'Numéro',                     extract: (b) => b.num || '' },
  { key: 'titre',                 label: 'Titre',                      extract: (b) => b.titre || '' },
  { key: 'description',           label: 'Description',                extract: (b) => b.description || '' },
  { key: 'type',                  label: 'Type',                       extract: (b) => libelleTypeEntretien(b.type) },
  { key: 'etat',                  label: 'État',                       extract: (b) => etatLabel(b.etat) },
  { key: 'urgence',               label: 'Urgence',                    extract: (b) => niveauLabel(b.urgence) },
  { key: 'prioriteLabel',         label: 'Priorité',                   extract: (b) => (b.priorite ? `${b.priorite} · ${prioriteLabel(b.priorite)}` : '') },
  { key: 'equipement',            label: 'Équipement',                 extract: (b) => b.equipementDesignation || b.immobilisation || '' },
  { key: 'lieu',                  label: 'Lieu',                       extract: (b) => b.lieuChemin || '' },
  { key: 'serviceNom',            label: 'Service',                    extract: (b) => b.serviceNom || b.service?.description || b.service?.label || '' },
  { key: 'prestataireNom',        label: 'Prestataire',                extract: (b) => b.prestataire?.raisonSociale || b.prestataire?.nom || '' },
  { key: 'depotNom',              label: 'Dépôt',                      extract: (b) => b.depotNom || b.depot?.codeDepots || b.depot?.libelle || '' },
  { key: 'gamme',                 label: 'Gamme',                      extract: (b) => b.gammeLibelle || '' },
  { key: 'demandeur',             label: 'Demandeur',                  extract: (b) => b.personnelDemandantNom || '' },
  { key: 'personnelCreationNom',  label: 'Créé par',                   extract: (b) => b.personnelCreationNom || '' },
  { key: 'date',                  label: 'Date',                       extract: (b) => formatDate(b.date) },
  { key: 'dateCreation',          label: 'Date de création',           extract: (b) => formatDate(b.dateCreation) },
  { key: 'dateIntervention',      label: 'Prise en charge',            extract: (b) => formatDate(b.dateIntervention) },
  { key: 'dateFinIntervention',   label: 'Fin d’intervention',         extract: (b) => formatDate(b.dateFinIntervention) },
  { key: 'dateCloture',           label: 'Date de clôture',            extract: (b) => formatDate(b.dateCloture) },
  { key: 'arretOblig',            label: 'Arrêt de l’équipement',      extract: (b) => (b.arretOblig ? t('Oui') : t('Non')) },
  { key: 'cause',                 label: 'Cause',                      extract: (b) => b.cause || '' },
  { key: 'effet',                 label: 'Effet',                      extract: (b) => b.effet || '' },
  { key: 'remede',                label: 'Remède',                     extract: (b) => b.remede || '' },
  { key: 'motif',                 label: 'Motif de suspension',        extract: (b) => b.motif || '' },
  { key: 'commentaire',           label: 'Commentaire',                extract: (b) => b.commentaire || '' },
  { key: 'slaReponse',            label: 'SLA réponse',                extract: (b) => b.sla?.statutReponse || '' },
  { key: 'slaResolution',         label: 'SLA résolution',             extract: (b) => b.sla?.statutResolution || '' },
  { key: 'dureeIntervenant',      label: 'Heures internes',            extract: (b) => nombre(b.dureeIntervenant) },
  { key: 'coutIntervenant',       label: 'Main-d’œuvre interne (DT)',  extract: (b) => nombre(b.coutIntervenant) },
  { key: 'dureePrestation',       label: 'Heures sous-traitance',      extract: (b) => nombre(b.dureePrestation) },
  { key: 'coutPrestation',        label: 'Sous-traitance (DT)',        extract: (b) => nombre(b.coutPrestation) },
  { key: 'coutTotal',             label: 'Coût total (DT)',            extract: (b) => nombre(b.coutTotal ?? b.cout?.coutTotal) },
];

function nombre(v) {
  return v == null || v === '' || Number.isNaN(Number(v)) ? '' : Number(v);
}

export const EXCEL_COLUMNS_OPTIONS = EXCEL_ALL_FIELDS.map(({ key, label }) => ({ key, label }));

