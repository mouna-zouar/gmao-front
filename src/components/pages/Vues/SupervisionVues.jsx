import { MonitorDot, Rocket, ServerCog } from 'lucide-react';
import PageVues from './PageVues';
import '../Supervision/Supervision.css';
import '../TableauDeBord/TableauDeBord.css';

// « Mise en route par service » affichée seule, avec la mise en page de la Supervision
const chargerMiseEnRoute = () => import('../Supervision/MiseEnRoute').then(({ default: MiseEnRoute }) => ({
  default: function MiseEnRouteSeule() {
    return (
      <div className="tb-container sv-page sv-v2 sv-mer-plein">
        <div className="sv-grille-panneaux"><MiseEnRoute /></div>
      </div>
    );
  },
}));

// Tout ce qui touche à la connexion des équipements, au même endroit
const VUES = [
  { cle: 'direct', label: 'En direct', icone: MonitorDot, chemin: '/supervision', charger: () => import('../Supervision/Supervision') },
  { cle: 'agents', label: 'Agents et appareils', icone: ServerCog, chemin: '/supervision', charger: () => import('../Supervision/ConnexionEquipements') },
  { cle: 'mise-en-route', label: 'Mise en route', icone: Rocket, chemin: '/supervision', charger: chargerMiseEnRoute },
];

export default function SupervisionVues() {
  return <PageVues vues={VUES} libelle="Supervision" />;
}
