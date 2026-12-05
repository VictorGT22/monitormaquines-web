'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth-context';
import { useMaquines } from '../lib/useMaquines';
import { useConsumXarxa } from '../lib/useConsumXarxa';
import { t } from '../lib/i18n';
import { IconaWifiOff, IconaEmpresa, IconaCalendari, IconaCerca, IconaCreu } from '../lib/icons';
import MaquinaCard from '../components/MaquinaCard';
import AppSelect from '../components/AppSelect';
import { getLogosClients } from '../lib/api';
import { retallaLogo } from '../lib/logoRetall';

const ESTATS_CHIP = ['marxa', 'parada', 'alarma', 'incomunicada', 'desactivada'];

export default function HomePage() {
  const { sessio, token } = useAuth();
  const esAdmin = sessio?.rol === 'admin';
  // Logos dels clients (els de l'ERP), un sol cop. Si falla, el desplegable mostra les inicials.
  const [logosClients, setLogosClients] = useState({});
  useEffect(() => {
    if (!esAdmin || !token) return;
    let viu = true;
    // Sense marges (mateix retall que l'ERP): així tots els logos es veuen de la mateixa mida.
    getLogosClients(token)
      .then((r) => Promise.all(Object.entries(r || {}).map(async ([clau, dades]) => [clau, await retallaLogo(dades)])))
      .then((files) => { if (viu) setLogosClients(Object.fromEntries(files)); })
      .catch((err) => console.warn('Logos de clients no disponibles:', err?.message || err));
    return () => { viu = false; };
  }, [esAdmin, token]);
  const idioma = sessio?.idioma || 'ca';
  const {
    maquines, carregant, comptesEstat, filtresAdmin,
    filtreEstat, setFiltreEstat,
    filtreClient, setFiltreClient,
    filtreAny, setFiltreAny,
    filtreText, setFiltreText,
    alertaCaigudaMultiple,
  } = useMaquines();

  const consum = useConsumXarxa();

  return (
    <div id="home-view">
      {alertaCaigudaMultiple ? (
        <div className="error-msg" style={{ display: 'block' }}>
          ⚠ {t(idioma, 'alerta_caiguda_multiple').replace('{n}', alertaCaigudaMultiple.length)}{' '}
          {alertaCaigudaMultiple.join(', ')}
        </div>
      ) : null}

      <div id="consum-xarxa-chip" title={`${consum.peticions} peticions\n\n${consum.detallText}`}>
        <span>Consum d’aquesta sessió</span>
        <strong>{consum.text}</strong>
      </div>

      {esAdmin && (
        <div id="admin-filtres" className="filtres-historic">
          <div className="filtre-client">
            <label>{t(idioma, 'admin_client')}</label>
            <AppSelect ariaLabel={t(idioma, 'admin_client')} value={filtreClient} onChange={setFiltreClient} icon={filtreClient ? null : <IconaEmpresa />} options={[
              { value: '', label: '— ' + t(idioma, 'admin_totsClients') + ' —' },
              ...(filtresAdmin?.clients || []).map((c) => ({ value: c.tenantId, label: c.nom, logo: logosClients[String(c.nom || '').trim().toUpperCase()] || null })),
            ]} />
          </div>
          <div className="filtre-any">
            <label>{t(idioma, 'f_any')}</label>
            <AppSelect ariaLabel={t(idioma, 'f_any')} value={filtreAny} onChange={setFiltreAny} icon={filtreAny ? null : <IconaCalendari />} options={[
              { value: '', label: t(idioma, 'f_tots') },
              ...(filtresAdmin?.anys || []).map((a) => ({ value: a, label: a })),
            ]} />
          </div>
          <div className="filtre-cerca">
            <label>{t(idioma, 'admin_cercarLbl')}</label>
            <div className="camp-cerca">
              <IconaCerca className="camp-cerca-icona" />
              <input
                type="text"
                placeholder={t(idioma, 'admin_cercar')}
                value={filtreText}
                onChange={(e) => setFiltreText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setFiltreText(''); }}
              />
              {filtreText ? (
                <button type="button" className="camp-cerca-netejar" aria-label={t(idioma, 'netejar_cerca')} onClick={() => setFiltreText('')}>
                  <IconaCreu />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {esAdmin && (
        <div id="chips-estat-maquines" className="chips-estat-maquines">
          {ESTATS_CHIP.map((estat) => (
            <button
              key={estat}
              type="button"
              className={'estat-badge estat-' + estat + ' clicable' + (filtreEstat === estat ? ' actiu' : '')}
              onClick={() => setFiltreEstat((prev) => (prev === estat ? null : estat))}
            >
              {estat === 'incomunicada' && <span className="estat-icona-wifi"><IconaWifiOff /></span>}
              <span className="estat-nom">{t(idioma, 'estat_' + estat)}</span>
              <span className="estat-comptador">{comptesEstat[estat]}</span>
            </button>
          ))}
        </div>
      )}

      <div id="maquines-grid">
        {carregant ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton-card" style={{ height: 210 }} />)
        ) : !maquines.length ? (
          <div className="empty-state">{t(idioma, 'buit_dades')}</div>
        ) : (
          maquines.map((m) => <MaquinaCard key={m.machineId} maquina={m} />)
        )}
      </div>
    </div>
  );
}
