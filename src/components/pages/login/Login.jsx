import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../constants/Authcontext';
import logo from '../../../assets/logo_SoftSys.png';
import dashboardBg from '../../../assets/dashboard-bg.webp';
import { Boxes, CalendarDays, Eye, EyeOff, LoaderCircle, Lock, LogIn, UserRound, Wrench } from 'lucide-react';
import { t } from '../../../i18n';
import './Login.css';

export default function Login() {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [voir, setVoir] = useState(false);

  const { login: doLogin } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const retour = params.get('retour');
  const destination = retour && retour.startsWith('/') && !retour.startsWith('//') ? retour : '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!login.trim() || !password) {
      setError('Merci de renseigner le login et le mot de passe.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await doLogin(login.trim(), password);
      navigate(destination, { replace: true });
    } catch (err) {
      const status = err.response?.status;
      if (status === 401) {
        setError('Login ou mot de passe incorrect.');
      } else if (status === 503) {
        setError("Service d'authentification indisponible. Réessaie plus tard.");
      } else {
        setError('Une erreur est survenue. Réessaie.');
      }
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // return (
  //   <div className="login-page">
  //     <img src={dashboardBg} className="login-bg-img" alt="" />
  //     <div className="login-card">
  //       <div className="login-card__header">
  //         <img src={logo} alt="SoftSys" className="login-card__logo" />
  //         <h1>GMAO</h1>
  //         <p>Connecte-toi pour accéder à l'application</p>
  //       </div>

  //       <form className="login-form" onSubmit={handleSubmit}>
  //         <div className="login-form__group">
  //           <label htmlFor="login">Login</label>
  //           <input
  //             id="login"
  //             type="text"
  //             value={login}
  //             onChange={(e) => setLogin(e.target.value)}
  //             autoFocus
  //             autoComplete="username"
  //             disabled={loading}
  //           />
  //         </div>

  //         <div className="login-form__group">
  //           <label htmlFor="password">Mot de passe</label>
  //           <input
  //             id="password"
  //             type="password"
  //             value={password}
  //             onChange={(e) => setPassword(e.target.value)}
  //             autoComplete="current-password"
  //             disabled={loading}
  //           />
  //         </div>

  //         {error && <div className="login-form__error">{error}</div>}

  //         <button type="submit" className="login-form__submit" disabled={loading}>
  //           {loading ? 'Connexion...' : 'Se connecter'}
  //         </button>
  //       </form>
  //     </div>
  //   </div>
  // );
  return (
    <div className="login-page login-page--split">
      <aside className="login-visuel">
        <img src={dashboardBg} className="login-visuel__img" alt="" />
        <div className="login-visuel__contenu">
          <span className="login-visuel__marque">SoftSys</span>
          <h2>GMAO</h2>
          <p>{t('Gestion de la maintenance assistée par ordinateur')}</p>
          <ul>
            <li><Wrench size={16} aria-hidden="true" />{t('Bons de maintenance et interventions')}</li>
            <li><Boxes size={16} aria-hidden="true" />{t('Suivi des équipements')}</li>
            <li><CalendarDays size={16} aria-hidden="true" />{t('Planning préventif')}</li>
          </ul>
        </div>
      </aside>

      <main className="login-panneau">
        <div className="login-card">
          <div className="login-card__header">
            <img src={logo} alt="SoftSys" className="login-card__logo" />
            <h1>{t('Connexion')}</h1>
            <p>{t('Connecte-toi pour accéder à l\'application')}</p>
          </div>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-form__group">
              <label htmlFor="login">{t('Login')}</label>
              <div className="login-champ">
                <UserRound size={17} aria-hidden="true" />
                <input id="login" type="text" value={login} onChange={(e) => setLogin(e.target.value)}
                  autoFocus autoComplete="username" disabled={loading} />
              </div>
            </div>

            <div className="login-form__group">
              <label htmlFor="password">{t('Mot de passe')}</label>
              <div className="login-champ">
                <Lock size={17} aria-hidden="true" />
                <input id="password" type={voir ? 'text' : 'password'} className={voir ? 'is-visible' : 'is-cache'} value={password} onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password" disabled={loading} />
                <button type="button" className={`login-champ__oeil ${voir ? 'is-actif' : ''}`} onClick={() => setVoir((v) => !v)}
                  aria-label={voir ? t('Masquer le mot de passe') : t('Afficher le mot de passe')} title={voir ? t('Masquer le mot de passe') : t('Afficher le mot de passe')}>
                  {voir
                    ? <EyeOff key="ferme" size={17} className="login-oeil-ico" aria-hidden="true" />
                    : <Eye key="ouvert" size={17} className="login-oeil-ico" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && <div className="login-form__error" role="alert">{t(error)}</div>}

            <button type="submit" className="login-form__submit" disabled={loading}>
              {loading ? <LoaderCircle size={17} className="login-tourne" aria-hidden="true" /> : <LogIn size={17} aria-hidden="true" />}
              {loading ? t('Connexion...') : t('Se connecter')}
            </button>
          </form>
        </div>
        <p className="login-pied">© SoftSys International</p>
      </main>
    </div>
  );
}