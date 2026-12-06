import { lazy, Suspense, useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { pagesDe, sectionsPermises, trouverPage } from '../../constants/navigation';
import { droitPage, useDroits } from '../../constants/privileges';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import {
  chargerCompteur, chargerNotifications, marquerLue, marquerToutesLues, viderNotifications,
  selectNotifCount, selectNotifications, selectNotifChargement,
} from '../../store/notificationsSlice';
import { useAuth } from '../../constants/Authcontext';
import { t, locale, SelecteurLangue } from '../../i18n';
import { History, X, Bell, ChevronDown, ChevronLeft, ChevronRight, LogOut, Menu, Search, Sparkles,
  Wrench, ClipboardCheck, CircleCheck, CircleX, ListChecks, MessageSquare, Clock, Activity, ShieldAlert, Gauge,
  Package, CalendarX, Mail, AlertTriangle, Stethoscope, BellOff, OctagonX } from 'lucide-react';

const NOTIF_ICONES = [
  [/^BON_(CREE|AFFECTE)/, Wrench, 'teal'],
  [/^(BON_A_VALIDER|ACHAT_VALIDATION)/, ClipboardCheck, 'ambre'],
  [/^BON_REFUSE/, CircleX, 'rouge'],
  [/^(BON_CLOTURE|REMISE_EN_SERVICE)/, CircleCheck, 'vert'],
  [/^TACHE/, ListChecks, 'bleu'],
  [/^COMMENTAIRE/, MessageSquare, 'bleu'],
  [/^SLA/, Clock, 'rouge'],
  [/^(ALERTE_MACHINE|AGENT_TERRAIN)/, Activity, 'rouge'],
  [/^MATERIOVIGILANCE/, ShieldAlert, 'rouge'],
  [/^METROLOGIE/, Gauge, 'orange'],
  [/^(STOCK|COMMANDE)/, Package, 'orange'],
  [/^CONFLIT/, CalendarX, 'ambre'],
  [/^LECTURE_ALERTE/, AlertTriangle, 'ambre'],
  [/^LECTURE/, Mail, 'violet'],
  [/^ETAT_EQUIPEMENT/, Stethoscope, 'rouge'],
  [/^BLOCAGE/, OctagonX, 'rouge'],
];
const sansEmoji = (texte) => (texte || '').replace(/^(?:[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D]|\s)+/u, '');
const iconeNotif = (type) => {
  const trouve = NOTIF_ICONES.find(([motif]) => motif.test(type || ''));
  return trouve ? { Icone: trouve[1], ton: trouve[2] } : { Icone: Bell, ton: 'gris' };
};
import './Layout.css';
import './BarreIa.css';
import logoSoftSys from '../../assets/logo_SoftSys.png';
import '../ui/BadgeStatut/statuts-harmonises.css';
import { appliquerOrdre, estCouleur, usePersonnalisationMenu } from './personnalisationMenu';

const AccesRefuse = lazy(() => import('../pages/Introuvable/AccesRefuse'));
const PersonnaliserMenu = lazy(() => import('./PersonnaliserMenu'));
const AssistantQuestions = lazy(() => import('../ui/AssistantQuestions/AssistantQuestions'));

const NB_RECENTS = 5;
const normaliser = (texte) => String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const cleRecents = (user) => `gmao-pages-recentes-${user?.id ?? user?.userId ?? user?.login ?? 'anonyme'}`;
function lireRecents(cle) {
  try { const v = JSON.parse(localStorage.getItem(cle) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

export default function Layout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userDropOpen, setUserDropOpen] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState(null);
  const [activePopup, setActivePopup] = useState(null);
  const [notifDropOpen, setNotifDropOpen] = useState(false);
  const dispatch = useAppDispatch();
  const notifications = useAppSelector(selectNotifications);
  const notifCount = useAppSelector(selectNotifCount);
  const notifLoading = useAppSelector(selectNotifChargement);
  const [assistantOuvert, setAssistantOuvert] = useState(false);
  const [assistantCharge, setAssistantCharge] = useState(false);
  if (assistantOuvert && !assistantCharge) setAssistantCharge(true);
  const fermerAssistant = useCallback(() => setAssistantOuvert(false), []);
  const [questionIa, setQuestionIa] = useState('');
  const [questionEnvoyee, setQuestionEnvoyee] = useState(null);
  const questionLue = useCallback(() => setQuestionEnvoyee(null), []);
  useEffect(() => {
    const ouvrirAssistant = () => setAssistantOuvert(true);
    window.addEventListener('gmao:assistant', ouvrirAssistant);
    return () => window.removeEventListener('gmao:assistant', ouvrirAssistant);
  }, []);
  const demanderIa = (e) => {
    e.preventDefault();
    const q = questionIa.trim();
    if (q) setQuestionEnvoyee(q);
    setQuestionIa('');
    setAssistantOuvert(true);
  };

  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const aDroit = useDroits();
  const [prefsMenu, enregistrerPrefsMenu] = usePersonnalisationMenu(user);
  const [menuPersoOuvert, setMenuPersoOuvert] = useState(false);
  const sections = useMemo(() => appliquerOrdre(sectionsPermises(aDroit), prefsMenu), [aDroit, prefsMenu]);
  const pagesPermises = useMemo(() => pagesDe(sections), [sections]);

  const handleLogout = () => {
    dispatch(viderNotifications());
    logout();
    navigate('/login', { replace: true });
  };

  const currentPath = location.pathname;

  const pageActive = trouverPage(currentPath, location.search);
  const activeNavItem = pageActive?.parent;
  const activeChild = pageActive && !pageActive.racine ? pageActive : null;

  const cle = cleRecents(user);
  const [recents, setRecents] = useState(() => ({ cle, liste: lireRecents(cle) }));
  let listeRecents = recents.cle === cle ? recents.liste : lireRecents(cle);
  if (pageActive && pageActive.path !== '/' && (recents.cle !== cle || listeRecents[0] !== pageActive.path)) {
    listeRecents = [pageActive.path, ...listeRecents.filter((p) => p !== pageActive.path)].slice(0, NB_RECENTS);
    setRecents({ cle, liste: listeRecents });
  }
  useEffect(() => {
    try { localStorage.setItem(recents.cle, JSON.stringify(recents.liste)); } catch {}
  }, [recents]);
  const pagesRecentes = listeRecents
    .map((p) => pagesPermises.find((page) => page.path === p))
    .filter((page) => page && page.path !== pageActive?.path)
    .slice(0, 4);
  const retirerRecent = (path) => setRecents({ cle, liste: listeRecents.filter((p) => p !== path) });
  const effacerRecents = () => setRecents({ cle, liste: pageActive && pageActive.path !== '/' ? [pageActive.path] : [] });

  const popupRef = useRef(null);
  useLayoutEffect(() => {
    const el = popupRef.current;
    if (!el) return undefined;
    const placer = () => {
      const bouton = el.parentElement?.querySelector('.nav-item');
      if (!bouton) return;
      const marge = 12;
      const b = bouton.getBoundingClientRect();
      const aDroite = b.left > window.innerWidth / 2;
      el.style.position = 'fixed';
      el.style.maxHeight = `${window.innerHeight - 2 * marge}px`;
      el.style.overflowY = 'auto';
      if (aDroite) { el.style.left = 'auto'; el.style.right = `${window.innerWidth - b.left + 8}px`; }
      else { el.style.right = 'auto'; el.style.left = `${b.right + 8}px`; }
      const h = el.offsetHeight;
      el.style.top = `${Math.max(marge, Math.min(b.top, window.innerHeight - marge - h))}px`;
    };
    placer();
    const fermer = () => setActivePopup(null);
    const nav = el.closest('.sidebar__nav');
    window.addEventListener('resize', placer);
    nav?.addEventListener('scroll', fermer, { passive: true });
    return () => {
      window.removeEventListener('resize', placer);
      nav?.removeEventListener('scroll', fermer);
    };
  }, [activePopup, sidebarOpen]);

  const [recherche, setRecherche] = useState('');
  const champRecherche = useRef(null);
  const resultats = useMemo(() => {
    const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
    if (mots.length === 0) return [];
    return pagesPermises.filter((page) => {
      const texte = normaliser([t(page.label), page.label, t(page.parent.label), page.parent.label, page.motsCles].join(' '));
      return mots.every((m) => texte.includes(m));
    });
  }, [recherche, pagesPermises]);
  const ouvrirPage = (page) => {
    setRecherche('');
    setActivePopup(null);
    navigate(page.path);
  };
  useEffect(() => {
    const surTouche = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSidebarOpen(true);
        setTimeout(() => champRecherche.current?.focus(), 50);
      }
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, []);

  useEffect(() => {
    if (activeNavItem && sidebarOpen) {
      setOpenSubmenu(activeNavItem.id);
    }
  }, [activeNavItem, sidebarOpen]);

  useEffect(() => {
    const charger = () => dispatch(chargerCompteur());
    charger();
    const interval = setInterval(() => { if (!document.hidden) charger(); }, 60000);
    const auRetour = () => { if (!document.hidden) charger(); };
    document.addEventListener('visibilitychange', auRetour);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', auRetour); };
  }, [dispatch]);

  const loadNotifications = () => dispatch(chargerNotifications());

  const toggleNotifDrop = () => {
    const opening = !notifDropOpen;
    setNotifDropOpen(opening);
    if (opening) loadNotifications();
  };

  const handleNotifClick = async (notif) => {
    if (!notif.lue) {
      try {
        await dispatch(marquerLue(notif.id)).unwrap();
      } catch (err) {
        console.error('Erreur marquage notification lue :', err);
      }
    }
    setNotifDropOpen(false);
    if (notif.lien) navigate(notif.lien);
  };

  const handleMarquerToutesLues = async (e) => {
    e.stopPropagation();
    try {
      await dispatch(marquerToutesLues()).unwrap();
    } catch (err) {
      console.error('Erreur marquage toutes notifications lues :', err);
    }
  };

  function formatNotifDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return t("à l'instant");
    if (diffMin < 60) return t('il y a {n} min', { n: diffMin });
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return t('il y a {n} h', { n: diffH });
    return d.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit' });
  }

  return (
    <div className="app-shell">

      <aside className={`sidebar ${sidebarOpen ? 'sidebar--open' : 'sidebar--closed'}`}
        style={estCouleur(prefsMenu.couleurBarre) ? { '--sb-bleu': prefsMenu.couleurBarre } : undefined}>
        <div className="sidebar__header">
          {sidebarOpen ? (
            <>
              <Link to="/" onClick={() => { setActivePopup(null); setOpenSubmenu(null); }} className="sidebar__logo-link">
                <img src={logoSoftSys} className="sidebar__logo-img" alt="SoftSys" />
              </Link>
              <button className="sidebar__close-btn" onClick={() => setSidebarOpen(false)} title={t('Réduire le menu')} aria-label={t('Réduire le menu')}>
                <ChevronLeft strokeWidth={2} aria-hidden="true" />
              </button>
            </>
          ) : (
            <button className="sidebar__menu-btn" onClick={() => setSidebarOpen(true)} title={t('Ouvrir le menu')} aria-label={t('Ouvrir le menu')}>
              <Menu aria-hidden="true" />
            </button>
          )}
        </div>

        {sidebarOpen && (
          <div className="sidebar__search">
            <Search strokeWidth={2} aria-hidden="true" />
            <input
              ref={champRecherche}
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && resultats[0]) ouvrirPage(resultats[0]);
                if (e.key === 'Escape') setRecherche('');
              }}
              placeholder={t('Chercher une page…')}
              aria-label={t('Chercher une page')}
              title={t('Raccourci : Ctrl+K')}
            />
            {recherche && (
              <button type="button" className="menu-recherche__effacer" onClick={() => setRecherche('')} aria-label={t('Effacer la recherche')}>
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <nav className="sidebar__nav">
          {sidebarOpen && recherche.trim() ? (
            <div className="menu-recherche">
              <span className="menu-groupe__titre">
                {resultats.length === 0 ? t('Aucune page trouvée') : t('Pages trouvées : {n}', { n: resultats.length })}
              </span>
              {resultats.map((page) => (
                <button key={page.path} type="button" className={`menu-lien nav-theme--${page.parent.id}`} onClick={() => ouvrirPage(page)}>
                  <span className="menu-lien__icone">{page.icon}</span>
                  <span className="menu-lien__textes">
                    <span className="menu-lien__titre">{t(page.label)}</span>
                    {!page.racine && <span className="menu-lien__groupe">{t(page.parent.label)}</span>}
                  </span>
                </button>
              ))}
            </div>
          ) : (<>
          {sidebarOpen && pagesRecentes.length > 0 && (
            <div className="menu-recents">
              <span className="menu-groupe__titre">
                <History size={13} aria-hidden="true" /> {t('Pages récentes')}
                <button type="button" className="menu-recents__effacer" onClick={effacerRecents}>{t('Tout effacer')}</button>
              </span>
              {pagesRecentes.map((page) => (
                <div key={page.path} className="menu-recent">
                  <Link to={page.path} className={`menu-lien menu-lien--compact nav-theme--${page.parent.id}`}>
                    <span className="menu-lien__icone">{page.icon}</span>
                    <span className="menu-lien__textes">
                      <span className="menu-lien__titre">{t(page.label)}</span>
                      {!page.racine && <span className="menu-lien__groupe">{t(page.parent.label)}</span>}
                    </span>
                  </Link>
                  <button
                    type="button"
                    className="menu-recent__retirer"
                    onClick={() => retirerRecent(page.path)}
                    aria-label={t('Retirer « {page} » des pages récentes', { page: t(page.label) })}
                    title={t('Retirer')}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {sections.map((section) => (
          <div key={section.id} className={`sidebar__section sidebar__section--${section.id}`}>
          {sidebarOpen ? (
            <span className={`sidebar__section-label sidebar__section-label--${section.id}`}>{t(section.label)}</span>
          ) : (
            <div className="sidebar__section-mini"><span>{t(section.label)}</span></div>
          )}
          {section.items.map((item) => (
            <div key={item.id} className="nav-item-wrap">
              <button
                className={`nav-item nav-item--${item.id} ${activeNavItem?.id === item.id ? 'nav-item--active' : ''} ${!sidebarOpen ? 'nav-item--icon-only' : ''}`}
                onClick={() => {
                  if (!sidebarOpen) {
                    setActivePopup(p => p === item.id ? null : item.id);
                  } else {
                    if (item.children) setOpenSubmenu(p => p === item.id ? null : item.id);
                  }
                }}
              >
                <span className="nav-item__icon">{item.icon}</span>
                {sidebarOpen && <span className="nav-item__label">{t(item.label)}</span>}
                {sidebarOpen && item.badge && <span className="nav-item__badge">{item.badge}</span>}
                {sidebarOpen && item.children && (
                  <ChevronDown strokeWidth={2.5} className={`nav-item__chevron--${item.id} ${openSubmenu === item.id ? 'nav-item__chevron--open' : ''}`} aria-hidden="true" />
                )}
                {item.badge && !sidebarOpen && <span className="nav-item__badge-dot" />}
              </button>

              {!sidebarOpen && activePopup === item.id && (
                <div className="nav-popup" ref={popupRef}>
                  <span className="nav-popup__title">{t(item.label)}</span>
                  {item.children ? (
                    <div
                      className={`nav-popup__grid ${item.children.length > 3 ? 'nav-popup__grid--many' : 'nav-popup__grid--few'} nav-popup__grid--n${Math.min(item.children.length, 3)}`}
                      style={{
                        maxHeight: item.children.length > 6 ? '320px' : 'none',
                        overflowY: item.children.length > 6 ? 'auto' : 'visible'
                      }}
                    >
                      {item.children.map(child => (
                        <Link key={child.path} to={child.path || '#'} className="nav-popup__card"
                          onClick={() => setActivePopup(null)}>
                          <div className={`nav-popup__card-icon nav-popup__card-icon--${item.id}`}>
                            {child.icon}
                          </div>
                          <span className="nav-popup__card-label">{t(child.label)}</span>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="nav-popup__simple">
                      <Link to={item.path || '#'} className={`nav-popup__simple-link nav-popup__simple-link--${item.id}`}
                        onClick={() => setActivePopup(null)}>
                        <div className={`nav-popup__card-icon nav-popup__card-icon--${item.id}`}>
                          {item.icon}
                        </div>
                        <span>{t(item.label)}</span>
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {sidebarOpen && item.children && (
                <div
                  className={`submenu ${openSubmenu === item.id ? 'submenu--open' : ''}`}
                  style={{
                    maxHeight: openSubmenu === item.id
                      ? (item.children.length > 8 ? '320px' : `${item.children.length * 40}px`)
                      : '0'
                  }}
                >
                  {item.children.map(child => (
                    <Link key={child.path} to={child.path || '#'}
                      aria-current={activeChild === child ? 'page' : undefined}
                      style={{ '--sm-c': `var(--color-${item.id})`, '--sm-bg': `var(--color-${item.id}-bg)` }}
                      className={`submenu__link submenu__link--${item.id} ${activeChild === child ? 'submenu__link--active' : ''}`}>
                      <span className={`submenu__link-icon submenu__link-icon--${item.id}`}>
                        {child.icon}
                      </span>
                      {t(child.label)}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          </div>
          ))}
          </>)}
        </nav>

        <div className="sidebar__footer">
          <button className={`nav-item nav-item--logout ${!sidebarOpen ? 'nav-item--icon-only' : ''}`} onClick={handleLogout}>
            <span className="nav-item__icon">
              <LogOut strokeWidth={1.75} className="nav-icon-svg" aria-hidden="true" />
            </span>
            {sidebarOpen && <span className="nav-item__label">{t('Déconnexion')}</span>}
          </button>
        </div>
      </aside>

      <header className={`navbar ${sidebarOpen ? 'navbar--shifted' : ''}`}>
        <div className="navbar__left">
          <button className="navbar__mobile-toggle" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label={t('Menu')}>
            <Menu aria-hidden="true" />
          </button>
          {!sidebarOpen && (
            <Link to="/" onClick={() => { setActivePopup(null); setOpenSubmenu(null); }} className="navbar__logo-link">
              <img src={logoSoftSys} className="navbar__logo-img" alt="SoftSys" />
            </Link>
          )}
          <div className="navbar__breadcrumb">
            <Link to="/" className="navbar__breadcrumb-root" onClick={() => { setActivePopup(null); setOpenSubmenu(null); }}>
              {t('Accueil')}
            </Link>

            {activeNavItem && currentPath !== '/' && (
              <>
                {activeNavItem.id !== 'dashboard' && (
                  <>
                    <ChevronRight strokeWidth={2} className="rtl-miroir" aria-hidden="true" />
                    <span className="navbar__breadcrumb-parent">
                      {t(activeNavItem.label)}
                    </span>
                  </>
                )}

                {activeChild && (
                  <>
                    <ChevronRight strokeWidth={2} className="rtl-miroir" aria-hidden="true" />
                    <span className="navbar__breadcrumb-current">{t(activeChild.label)}</span>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <form className="navbar__ia" onSubmit={demanderIa} role="search">
          <Sparkles strokeWidth={2} className="navbar__ia-icone" aria-hidden="true" />
          <input type="text" value={questionIa} onChange={(e) => setQuestionIa(e.target.value)}
            placeholder={t('Demander à l’IA…')} aria-label={t('Demander à l’IA')} />
          <button type="submit" className="navbar__ia-envoyer" aria-label={t('Demander à l’IA')} title={t('Demander à l’IA')}>
            <ChevronRight strokeWidth={2.4} className="rtl-miroir" aria-hidden="true" />
          </button>
        </form>

        <div className="navbar__right">
          <button type="button" className="navbar__icon-btn navbar__icon-btn--ia" onClick={() => setAssistantOuvert(true)}
            title={t('Demander à l’IA')} aria-label={t('Demander à l’IA')}>
            <Sparkles strokeWidth={2} aria-hidden="true" />
          </button>

          <div className="navbar__notif-container" style={{ position: 'relative' }}>
            <button className="navbar__icon-btn navbar__icon-btn--notif" onClick={toggleNotifDrop} title={t('Notifications')} aria-label={t('Notifications')}>
              <Bell strokeWidth={1.75} aria-hidden="true" />
              {notifCount > 0 && (
                <span className="navbar__notif-badge">{notifCount > 99 ? '99+' : notifCount}</span>
              )}
            </button>

            {notifDropOpen && (
              <div className="user-dropdown notif-dropdown" style={{ insetInlineEnd: 0, width: '350px' }}>
                <div className="user-dropdown__header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <p className="user-dropdown__name">{t('Notifications')}</p>
                  {notifCount > 0 && (
                    <button className="notif-dropdown__mark-all" onClick={handleMarquerToutesLues}>
                      {t('Tout marquer lu')}
                    </button>
                  )}
                </div>
                <div className="user-dropdown__menu" style={{ maxHeight: '400px', overflowY: 'auto' }}>
                  {notifLoading ? (
                    <div style={{ padding: '16px', textAlign: 'center', color: '#666' }}>{t('Chargement...')}</div>
                  ) : notifications.length === 0 ? (
                    <div className="notif-dropdown__vide"><BellOff size={22} strokeWidth={1.75} /><span>{t('Aucune notification')}</span></div>
                  ) : (
                    notifications.map((notif) => {
                      const { Icone, ton } = iconeNotif(notif.type);
                      return (
                      <button
                        key={notif.id}
                        className={`notif-dropdown__item ${!notif.lue ? 'notif-dropdown__item--non-lue' : ''}`}
                        onClick={() => handleNotifClick(notif)}
                      >
                        <span className={`notif-dropdown__icon notif-ton--${ton}`}><Icone size={16} strokeWidth={2} /></span>
                        <span className="notif-dropdown__body">
                          <span className="notif-dropdown__message">{sansEmoji(notif.message)}</span>
                          <span className="notif-dropdown__date">{formatNotifDate(notif.dateCreation)}</span>
                        </span>
                        {!notif.lue && <span className="notif-dropdown__dot" />}
                      </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="navbar__divider" />

          <div className="navbar__user">
            <button className="user-btn" onClick={() => setUserDropOpen(!userDropOpen)}>
              <div className="user-btn__info">
                <span className="user-btn__name">{user?.login || t('Utilisateur')}</span>
                <span className="user-btn__role">{user?.admin ? t('Administrateur') : t('Utilisateur')}</span>
              </div>
              <ChevronDown strokeWidth={2.5} className={`user-btn__chevron ${userDropOpen ? 'user-btn__chevron--open' : ''}`} aria-hidden="true" />
            </button>

            {userDropOpen && (
              <div className="user-dropdown">
                <div className="user-dropdown__header">
                  <p className="user-dropdown__name">{user?.login || t('Utilisateur')}</p>
                  <p className="user-dropdown__email">{user?.admin ? t('Administrateur') : t('Utilisateur')}</p>
                </div>
                <div className="user-dropdown__langue">
                  <span className="user-dropdown__langue-titre">{t('Langue')}</span>
                  <SelecteurLangue className="layout-langue" />
                </div>
                <div className="user-dropdown__menu">
                  <Link to="/" className="user-dropdown__link" onClick={() => setUserDropOpen(false)}>{t('Dashboard')}</Link>
                  <Link to="/parametres-systeme" className="user-dropdown__link" onClick={() => setUserDropOpen(false)}>{t('Paramètres')}</Link>
                  <a href="#" className="user-dropdown__link" onClick={(e) => { e.preventDefault(); setUserDropOpen(false); setMenuPersoOuvert(true); }}>{t('Personnaliser le menu')}</a>
                  <div className="user-dropdown__separator" />
                  <a href="#" className="user-dropdown__link user-dropdown__link--danger" onClick={(e) => { e.preventDefault(); handleLogout(); }}>{t('Déconnexion')}</a>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className={`main-content ${sidebarOpen ? 'main-content--shifted' : ''}`} onClick={() => setActivePopup(null)}>
        {aDroit(droitPage(currentPath)) ? children : <Suspense fallback={null}><AccesRefuse /></Suspense>}
      </main>

      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      {menuPersoOuvert && (
        <Suspense fallback={null}>
          <PersonnaliserMenu
            ouvert
            onFermer={() => setMenuPersoOuvert(false)}
            sections={sections}
            prefs={prefsMenu}
            onEnregistrer={enregistrerPrefsMenu}
          />
        </Suspense>
      )}

      {assistantCharge && (
        <Suspense fallback={null}>
          <AssistantQuestions ouvert={assistantOuvert} onFermer={fermerAssistant} questionInitiale={questionEnvoyee} onQuestionLue={questionLue} />
        </Suspense>
      )}
    </div>
  );
}