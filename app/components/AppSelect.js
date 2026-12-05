'use client';

import { useEffect, useId, useRef, useState } from 'react';

// Logo d'una opció de client (estil desplegable de l'ERP). Al botó només surt si n'hi ha;
// a la llista ocupa una columna fixa separada amb una línia, buida si el client no en té.
function LogoOpcio({ option, enLlista = false }) {
  if (!('logo' in option)) return null;
  const img = option.logo ? <img className="app-select-logo" src={option.logo} alt="" draggable={false} /> : null;
  if (!enLlista) return img;
  return <span className="app-select-cli">{img}</span>;
}

// `icon`: icona fixa a l'esquerra del botó. Una opció amb la clau `logo` (data URL o null)
// mostra el logo (o les inicials) al botó i a la llista.
export default function AppSelect({ value = '', onChange, options = [], ariaLabel, className = '', icon = null }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const listId = useId();
  const normalizedValue = String(value ?? '');
  const selected = options.find((option) => String(option.value) === normalizedValue) || options[0];

  useEffect(() => {
    const close = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);

  const select = (nextValue) => {
    onChange(String(nextValue));
    setOpen(false);
  };

  const onKeyDown = (event) => {
    if (event.key === 'Escape') { setOpen(false); return; }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setOpen((current) => !current);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const currentIndex = Math.max(0, options.findIndex((option) => String(option.value) === normalizedValue));
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    const nextIndex = Math.min(options.length - 1, Math.max(0, currentIndex + direction));
    if (options[nextIndex]) select(options[nextIndex].value);
  };

  return (
    <div ref={rootRef} className={`app-select${open ? ' open' : ''}${className ? ` ${className}` : ''}`}>
      <button
        type="button"
        className="app-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={onKeyDown}
      >
        {icon ? <span className="app-select-icona" aria-hidden="true">{icon}</span> : null}
        {selected ? <LogoOpcio option={selected} /> : null}
        <span className="app-select-text">{selected?.label ?? ''}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
      </button>
      {open && (
        <div className="app-select-menu" id={listId} role="listbox" aria-label={ariaLabel}>
          {options.map((option) => {
            const active = String(option.value) === normalizedValue;
            return (
              <button
                type="button"
                role="option"
                aria-selected={active}
                className={active ? 'selected' : ''}
                key={String(option.value)}
                onClick={() => select(option.value)}
              >
                <span className="app-select-opcio"><LogoOpcio option={option} enLlista /><span className="app-select-opcio-text">{option.label}</span></span>{active && <span className="app-select-check">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
