import { useEffect, useState } from 'react';
import { Layers, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import modeleAppareilService from '../../../services/modeleAppareilService';
import AppliquerModele from '../ModelesAppareils/AppliquerModele';
import { modelePour, nomModele } from '../ModelesAppareils/modeleAppareil';
import { t } from '../../../i18n';

/** Fiche équipement : modèle d'appareil de la bibliothèque (appliquer) ou création d'un modèle depuis cet équipement. */
export default function EquipementModele({ equipementId, marque, modele, Bloc, onApplique }) {
  const navigate = useNavigate();
  const [modeles, setModeles] = useState(null);
  const [ouvert, setOuvert] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => { modeleAppareilService.liste().then(setModeles).catch(() => setModeles([])); }, []);
  const trouve = modelePour(modeles, marque, modele);

  const creer = async () => {
    setEnvoi(true);
    setMessage(null);
    try {
      const m = await modeleAppareilService.depuisEquipement(equipementId);
      setModeles((l) => [...(l || []), m]);
      setMessage({ ok: true, texte: t('Modèle « {m} » créé : il peut maintenant être appliqué aux équipements du même modèle.', { m: nomModele(m) }) });
    } catch (e) {
      setMessage({ ok: false, texte: e?.response?.data?.message || t('Création impossible.') });
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <Bloc titre={t('Modèle d’appareil')} icone={Layers}>
      {modeles === null ? (
        <p className="eq-vide-texte"><Loader2 size={15} className="eq-tourne" /> {t('Chargement…')}</p>
      ) : trouve ? (
        <div className="eq-modele">
          <span className="eq-lia-detail">
            {t('« {m} » : {l} liaison(s) · {r} règle(s) · {p} préventif(s)', { m: nomModele(trouve), l: trouve.liaisons?.length || 0, r: trouve.regles?.length || 0, p: trouve.preventifs?.length || 0 })}
          </span>
          <div className="eq-lia-actions">
            <button type="button" className="eq-lien" onClick={() => setOuvert(true)}>{t('Appliquer à cet équipement')}</button>
            <button type="button" className="eq-lien" onClick={() => navigate('/parametres-systeme?r=modeles')}>{t('Voir les modèles')}</button>
          </div>
        </div>
      ) : (
        <div className="eq-modele">
          <span className="eq-lia-detail">{t('Aucun modèle pour {m}. Une fois cet équipement configuré, reprenez sa configuration pour tous les appareils identiques.', { m: [marque, modele].filter(Boolean).join(' ') || t('cet appareil') })}</span>
          <div className="eq-lia-actions">
            <button type="button" className="eq-lien" disabled={envoi} onClick={creer}>
              {envoi && <Loader2 size={13} className="eq-tourne" />} {t('Créer un modèle à partir de cet équipement')}
            </button>
          </div>
        </div>
      )}
      {message && <p className={`eq-modele-message ${message.ok ? 'is-ok' : 'is-ko'}`} role="status">{message.texte}</p>}
      {trouve && ouvert && (
        <AppliquerModele ouvert modele={trouve} equipementIds={[equipementId]}
          onFermer={() => setOuvert(false)} onApplique={onApplique} />
      )}
    </Bloc>
  );
}
