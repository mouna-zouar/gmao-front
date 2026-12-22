import { ShieldAlert } from 'lucide-react';
import { t } from '../../i18n';
import './BadgeCloture.css';

const LIBELLES = {
  FORCEE: { label: 'Clôture forcée', aide: 'Clôturé sans remise en service conforme (clôture forcée)', ton: 'rouge' },
  SANS_REMISE: { label: 'Sans remise', aide: 'Clôturé sans remise en service : équipement à changer ou hors service', ton: 'ambre' },
};

export default function BadgeCloture({ type, motif, compact = false }) {
  const def = LIBELLES[type];
  if (!def) return null;
  const titre = [t(def.aide), motif ? `« ${motif} »` : null].filter(Boolean).join('\n');
  return (
    <span className={`badge-cloture badge-cloture--${def.ton}${compact ? ' badge-cloture--compact' : ''}`} title={titre}>
      <ShieldAlert size={compact ? 11 : 12} aria-hidden="true" /> {t(def.label)}
    </span>
  );
}
