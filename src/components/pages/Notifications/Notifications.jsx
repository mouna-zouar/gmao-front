import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { Badge, PageListe } from '../../commun';
import { useAppDispatch } from '../../../store/hooks';
import { chargerCompteur, chargerATraiter } from '../../../store/notificationsSlice';
import notificationService from '../../../services/notificationService';
import { NOTIF_CATEGORIES, AUTRE_CATEGORIE, categorieNotif, sansEmoji } from '../../Layout/notifIcones';
import { t, locale } from '../../../i18n';
import '../../Layout/Layout.css';
import './Notifications.css';

const dateHeure = (iso) => (iso ? new Date(iso).toLocaleString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '');

export default function Notifications() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [liste, setListe] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [vue, setVue] = useState('');

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const page = await notificationService.lister(0, 500);
      setListe(Array.isArray(page) ? page : (page?.content ?? []));
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Les notifications n’ont pas pu être chargées.'));
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    let annule = false;
    notificationService.lister(0, 500)
      .then((page) => { if (!annule) setListe(Array.isArray(page) ? page : (page?.content ?? [])); })
      .catch((e) => { if (!annule) setErreur(e?.response?.data?.message || t('Les notifications n’ont pas pu être chargées.')); })
      .finally(() => { if (!annule) setChargement(false); });
    return () => { annule = true; };
  }, []);

  const rafraichirCloche = () => { dispatch(chargerCompteur()); dispatch(chargerATraiter()); };

  const ouvrir = async (n) => {
    if (!n.lue) {
      try {
        await notificationService.marquerLue(n.id);
        setListe((l) => l.map((x) => (x.id === n.id ? { ...x, lue: true } : x)));
        rafraichirCloche();
      } catch {}
    }
    if (n.lien) navigate(n.lien);
  };

  const toutLu = async () => {
    try {
      await notificationService.marquerToutesLues();
      setListe((l) => l.map((x) => ({ ...x, lue: true })));
      rafraichirCloche();
    } catch (e) {
      setErreur(e?.response?.data?.message || t('Impossible de tout marquer comme lu.'));
    }
  };

  const nonLues = liste.filter((n) => !n.lue).length;
  const parCategorie = useMemo(() => {
    const m = {};
    liste.forEach((n) => { const c = categorieNotif(n.type).cle; m[c] = (m[c] || 0) + 1; });
    return m;
  }, [liste]);
  const lignes = liste
    .filter((n) => (vue === '' ? true : vue === 'nonLues' ? !n.lue : categorieNotif(n.type).cle === vue))
    .sort((a, b) => String(b.dateCreation || '').localeCompare(String(a.dateCreation || '')));

  const colonnes = [
    {
      cle: 'type', label: 'Type', filtre: 'liste', valeur: (n) => t(categorieNotif(n.type).label),
      rendu: (n) => {
        const { Icone, ton, label } = categorieNotif(n.type);
        return (
          <span className="ntf-type">
            <span className={`notif-dropdown__icon notif-ton--${ton}`}><Icone size={15} strokeWidth={2} /></span>
            {t(label)}
          </span>
        );
      },
    },
    {
      cle: 'message', label: 'Message', valeur: (n) => sansEmoji(n.message),
      rendu: (n) => <span className={`ntf-message${n.lue ? '' : ' is-non-lue'}`}>{sansEmoji(n.message)}</span>,
    },
    { cle: 'date', label: 'Date', valeur: (n) => n.dateCreation || '', texte: (n) => dateHeure(n.dateCreation), rendu: (n) => <span className="ntf-date">{dateHeure(n.dateCreation)}</span> },
    {
      cle: 'lue', label: 'État', filtre: 'liste', valeur: (n) => (n.lue ? t('Lue') : t('Non lue')),
      rendu: (n) => <Badge ton={n.lue ? 'gris' : 'bleu'}>{n.lue ? t('Lue') : t('Non lue')}</Badge>,
    },
  ];

  const categoriesPresentes = [...NOTIF_CATEGORIES, AUTRE_CATEGORIE].filter((c) => parCategorie[c.cle]);

  return (
    <PageListe
      icone={Bell}
      titre={t('Notifications')}
      sousTitre={t('{n} notification(s), dont {m} non lue(s)', { n: liste.length, m: nonLues })}
      filtres={(
        <select value={vue} onChange={(e) => setVue(e.target.value)} aria-label={t('Vue')}>
          <option value="">{`${t('Toutes')} (${liste.length})`}</option>
          <option value="nonLues">{`${t('Non lues')} (${nonLues})`}</option>
          {categoriesPresentes.map((c) => <option key={c.cle} value={c.cle}>{`${t(c.label)} (${parCategorie[c.cle]})`}</option>)}
        </select>
      )}
      colonnes={colonnes}
      lignes={lignes}
      chargement={chargement}
      erreur={erreur}
      onOuvrir={ouvrir}
      actions={[
        { label: t('Ouvrir'), icone: ExternalLink, classe: 'cl-action--teal', besoinSelection: true, onClick: (n) => ouvrir(n) },
        { label: t('Tout marquer comme lu'), icone: CheckCheck, classe: 'cl-action--bleu', desactive: nonLues === 0, onClick: toutLu },
        { label: t('Actualiser'), icone: RefreshCw, classe: 'cl-action--gris', desactive: chargement, onClick: charger },
      ]}
      recherchePlaceholder={t('Rechercher dans les notifications...')}
      cleStockage="notifications"
      nomExport="notifications"
      taillePage={20}
      vide={{ aucun: t('Aucune notification'), aucunFiltre: t('Aucune notification ne correspond à ces filtres.') }}
    />
  );
}
