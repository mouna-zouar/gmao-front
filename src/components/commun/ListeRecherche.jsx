import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import './ListeRecherche.css';

const ListeRecherche = ({
  id,
  name,
  value,
  onChange,
  options,
  getValue = (o) => o.id,
  getLabel = (o) => o.label ?? o.nom ?? String(o),
  getOptionHint = () => null,
  isOptionDisabled = () => false,
  placeholder = 'Sélectionner...',
  emptyMessage = 'Aucun résultat',
  allowEmpty = false,
  emptyOptionLabel = '— Aucun —',
  disabled = false,
  loading = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const [position, setPosition] = useState(null);

  useLayoutEffect(() => {
    if (!isOpen) return undefined;
    const placer = () => {
      const zone = containerRef.current?.getBoundingClientRect();
      if (!zone) return;
      const marge = 6;
      const dessous = window.innerHeight - zone.bottom - marge - 8;
      const dessus = zone.top - marge - 8;
      const enHaut = dessous < 200 && dessus > dessous;
      setPosition({
        left: zone.left,
        width: zone.width,
        top: enHaut ? undefined : zone.bottom + marge,
        bottom: enHaut ? window.innerHeight - zone.top + marge : undefined,
        hauteur: Math.max(120, Math.min(240, enHaut ? dessus : dessous) - 12),
      });
    };
    placer();
    window.addEventListener('resize', placer);
    window.addEventListener('scroll', placer, true);
    return () => {
      window.removeEventListener('resize', placer);
      window.removeEventListener('scroll', placer, true);
    };
  }, [isOpen]);

  const selected = options.find((o) => String(getValue(o)) === String(value));
  const selectedLabel = selected ? getLabel(selected) : '';

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target) && !menuRef.current?.contains(e.target)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setSearch('');
        inputRef.current?.blur();
      }
    };
    if (isOpen) document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  const handleFocus = () => {
    if (disabled) return;
    setIsOpen(true);
    setSearch(selectedLabel);
    setTimeout(() => inputRef.current?.select(), 0);
  };

  const handleInputChange = (e) => {
    setSearch(e.target.value);
    if (!isOpen) setIsOpen(true);
  };

  const handleSelect = (opt) => {
    if (isOptionDisabled(opt)) return;
    onChange({ target: { name, value: String(getValue(opt)) } });
    setIsOpen(false);
    setSearch('');
    inputRef.current?.blur();
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange({ target: { name, value: '' } });
    setSearch('');
    inputRef.current?.focus();
  };

  const term = search.trim().toLowerCase();
  const isSelectedLabel = selected && term === selectedLabel.toLowerCase();
  const filtered = (!term || isSelectedLabel)
    ? options
    : options.filter((o) => getLabel(o).toLowerCase().includes(term));

  const displayValue = isOpen ? search : selectedLabel;

  return (
    <div className="rm-select" ref={containerRef}>
      <div className={`rm-select-input-wrap ${isOpen ? 'is-open' : ''}`}>
        <Search size={15} strokeWidth={2.3} className="rm-select-icon" />

        <input
          ref={inputRef}
          id={id}
          type="text"
          className="rm-select-input"
          value={displayValue}
          onChange={handleInputChange}
          onFocus={handleFocus}
          placeholder={loading ? 'Chargement...' : (selected ? '' : placeholder)}
          disabled={disabled || loading}
          autoComplete="off"
        />

        {(selected || search) && !disabled && !loading && (
          <button
            type="button"
            className="rm-select-clear"
            onClick={handleClear}
            aria-label="Effacer"
            tabIndex={-1}
          >
            <X size={13} strokeWidth={2.5} />
          </button>
        )}

        <ChevronDown
          size={15}
          strokeWidth={2.3}
          className={`rm-select-chevron ${isOpen ? 'rotated' : ''}`}
        />
      </div>

      {isOpen && position && createPortal(
        <div
          ref={menuRef}
          className="rm-select-menu"
          style={{ position: 'fixed', left: position.left, width: position.width, right: 'auto', top: position.top ?? 'auto', bottom: position.bottom ?? 'auto', zIndex: 3000 }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="rm-select-options" style={{ maxHeight: position.hauteur }}>
            {allowEmpty && !term && (
              <button
                type="button"
                className={`rm-select-option ${!value ? 'is-selected' : ''}`}
                onClick={() => handleSelect({ id: '' })}
              >
                <span className="rm-select-option-main">
                  <span className="rm-select-option-label">{emptyOptionLabel}</span>
                </span>
                {!value && <Check size={14} strokeWidth={3} />}
              </button>
            )}

            {filtered.length === 0 && (!allowEmpty || term) ? (
              <div className="rm-select-empty">{emptyMessage}</div>
            ) : (
              filtered.map((o) => {
                const val = String(getValue(o));
                const isSelected = val === String(value);
                const hint = getOptionHint(o);
                const optDisabled = isOptionDisabled(o);
                return (
                  <button
                    key={val}
                    type="button"
                    className={`rm-select-option ${isSelected ? 'is-selected' : ''} ${optDisabled ? 'is-disabled' : ''}`}
                    disabled={optDisabled}
                    onClick={() => handleSelect(o)}
                  >
                    <span className="rm-select-option-main">
                      <span className="rm-select-option-label">{getLabel(o)}</span>
                      {hint && (
                        <span className="rm-select-option-hint">{hint}</span>
                      )}
                    </span>
                    {isSelected && <Check size={14} strokeWidth={3} />}
                  </button>
                );
              })
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
};

export default ListeRecherche;
