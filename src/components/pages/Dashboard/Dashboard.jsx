import React from 'react';
import { Link } from 'react-router-dom';
import SpotlightCard from '../../ui/Spotlightcard';
import './Dashboard.css';
import { NAV_ITEMS, NAV_SECTIONS, filtrerItems } from '../../../constants/navigation';
import { useModuleAffiche } from '../../../utils/moduleAffiche';
import { useDroits } from '../../../constants/privileges';
import dashboardBg from '../../../assets/dashboard-bg.webp';
import { t, locale } from '../../../i18n';

export default function Dashboard() {
  const aDroit = useDroits();
  // cartes du module choisi dans la barre du haut (GMAO ou PARC) ; tous les modules si un seul est permis
  const moduleAffiche = useModuleAffiche();
  const itemsModule = NAV_SECTIONS.find((s) => s.id === moduleAffiche)?.items || NAV_ITEMS;
  // const modules = filtrerItems(NAV_ITEMS.filter((item) => item.id !== 'dashboard'), aDroit);
  const modules = filtrerItems(itemsModule.filter((item) => item.id !== 'dashboard'), aDroit);

  return (
    <div className="dashboard-wrapper">
      <img src={dashboardBg} className="dashboard-bg-img" alt="" />
      <div className="dashboard-overlay-content">
        <div className="dashboard-header">
          <h1>{t('GMAO - Gestion de la Maintenance')}</h1>
          <p>{t('Bienvenue dans votre espace de gestion de maintenance assistée par ordinateur')}</p>
        </div>

        <div className="dashboard-grid">
          {modules.map((item) => {
            const libelle = t(item.label);
            return (
              <SpotlightCard
                key={item.id}
                // spotlightColor="rgba(45, 212, 191, 0.25)"
                spotlightColor="rgba(7, 148, 164, 0.16)"
                className="dashboard-card"
              >
                <div className="card-inner">
                  <div className="card-front">
                    <div className="icon-wrapper">
                      {React.cloneElement(item.icon, { width: 40, height: 40 })}
                    </div>
                    <h3>{libelle}</h3>
                    <p className="card-description">
                      {t('Gérer les {module}', { module: libelle.toLocaleLowerCase(locale()) })}
                    </p>
                  </div>

                  <div className="card-back">
                    {item.children?.length > 0 ? (
                      <div className={`sub-module-grid ${item.children.length > 4 ? 'compact' : ''}`}>
                        {item.children.map((child, idx) => (
                          <Link key={idx} to={child.path || '#'} className="sub-module-item">
                            <div className="sub-module-icon">
                              {React.cloneElement(child.icon, {
                                width: item.children.length > 4 ? 14 : 18,
                                height: item.children.length > 4 ? 14 : 18,
                              })}
                            </div>
                            <span>{t(child.label)}</span>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div className="sub-module-single">
                        <Link to={item.path || '#'} className="sub-module-item">
                          <div className="sub-module-icon">
                            {React.cloneElement(item.icon, { width: 22, height: 22 })}
                          </div>
                          <span>{t('Accéder')}</span>
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      </div>
    </div>
  );
}