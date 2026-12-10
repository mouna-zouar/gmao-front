import { CalendarDays, UserCog, Users } from 'lucide-react';
import PageVues from './PageVues';

// Les trois plannings existants réunis sous un seul menu « Planning »
const VUES = [
  { cle: 'bons', label: 'Bons', icone: CalendarDays, chemin: '/planning-bon-maintenance', charger: () => import('../planning/Planningbonmaintenance') },
  { cle: 'equipe', label: 'Équipe', icone: Users, chemin: '/planning-equipe', charger: () => import('../planning/PlanningEquipe') },
  { cle: 'technicien', label: 'Technicien', icone: UserCog, chemin: '/planning-technicien', charger: () => import('../planning/Planningtechnicien') },
];

export default function Planning() {
  return <PageVues vues={VUES} libelle="Planning" />;
}
