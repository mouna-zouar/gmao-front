import { CirclePause, Coins, Gauge, ShieldAlert, Timer, Zap } from 'lucide-react';
import PageVues from './PageVues';

// Les pages d'analyse réunies sous un seul menu ; « Risque » est le score de risque unique (l'ancienne maintenance prédictive)
const VUES = [
  { cle: 'cout', label: 'Coût', icone: Coins, chemin: '/cout', charger: () => import('../Cout/Cout') },
  { cle: 'sla', label: 'SLA', icone: Timer, chemin: '/sla', charger: () => import('../Sla/Sla') },
  { cle: 'disponibilite', label: 'Disponibilité', icone: Gauge, chemin: '/disponibilite', charger: () => import('../Disponibilite/Disponibilite') },
  { cle: 'risque', label: 'Score de risque', icone: ShieldAlert, chemin: '/risque', charger: () => import('../Risque/Risque') },
  { cle: 'anomalies', label: 'Anomalies', icone: Zap, chemin: '/anomalies', charger: () => import('../Anomalies/Anomalies') },
  { cle: 'blocages', label: 'Blocages', icone: CirclePause, chemin: '/blocages-immobilisation', charger: () => import('../Blocagesimmobilisation/Blocagesimmobilisation') },
];

export default function Analyses() {
  return <PageVues vues={VUES} libelle="Analyses" />;
}
