import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Layers, ChevronRight } from 'lucide-react';

export type FidelityMode = 'lowfi' | 'midfi' | 'hifi';

export const FIDELITY_MODES: readonly FidelityMode[] = ['lowfi', 'midfi', 'hifi'] as const;
export const FIDELITY_STORAGE_KEY = 'cakepin_design_fidelity';
const COLLAPSED_KEY = 'cakepin_fidelity_switcher_collapsed';

export function parseFidelity(raw: string | null | undefined): FidelityMode | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase() as FidelityMode;
  return FIDELITY_MODES.includes(normalized) ? normalized : null;
}

export function resolveInitialFidelity(
  search: string = typeof window !== 'undefined' ? window.location.search : '',
  storedValue: string | null = typeof window !== 'undefined'
    ? (() => {
        try {
          return localStorage.getItem(FIDELITY_STORAGE_KEY);
        } catch {
          return null;
        }
      })()
    : null
): FidelityMode {
  try {
    const params = new URLSearchParams(search);
    const fromQuery = parseFidelity(params.get('fidelity'));
    if (fromQuery) return fromQuery;
  } catch {
    // ignore URL parsing errors
  }

  const fromStorage = parseFidelity(storedValue);
  if (fromStorage) return fromStorage;

  return 'hifi';
}

interface FidelityContextValue {
  fidelity: FidelityMode;
  setFidelity: (mode: FidelityMode) => void;
  isLowFi: boolean;
  isMidFi: boolean;
  isHiFi: boolean;
}

const FidelityContext = createContext<FidelityContextValue>({
  fidelity: 'hifi',
  setFidelity: () => {},
  isLowFi: false,
  isMidFi: false,
  isHiFi: true,
});

export function FidelityProvider({ children }: { children: React.ReactNode }) {
  const [fidelity, setFidelityState] = useState<FidelityMode>(() => resolveInitialFidelity());

  const setFidelity = useCallback((next: FidelityMode) => {
    setFidelityState(next);
    if (typeof window === 'undefined') return;

    try {
      localStorage.setItem(FIDELITY_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }

    try {
      const url = new URL(window.location.href);
      if (next === 'hifi') {
        url.searchParams.delete('fidelity');
      } else {
        url.searchParams.set('fidelity', next);
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore history errors
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.fidelity = fidelity;
  }, [fidelity]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = parseFidelity(params.get('fidelity'));
      if (fromQuery) setFidelityState(fromQuery);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const value: FidelityContextValue = {
    fidelity,
    setFidelity,
    isLowFi: fidelity === 'lowfi',
    isMidFi: fidelity === 'midfi',
    isHiFi: fidelity === 'hifi',
  };

  return <FidelityContext.Provider value={value}>{children}</FidelityContext.Provider>;
}

export function useFidelity(): FidelityContextValue {
  return useContext(FidelityContext);
}

const MODE_META: Record<FidelityMode, { short: string; label: string; desc: string }> = {
  lowfi: {
    short: 'Low-Fi',
    label: 'Wireframe / Blueprint Alur',
    desc: 'Sketsa wireframe murni: kotak tajam, font monospace, zona IA, placeholder silang X, tanpa warna & bayangan.',
  },
  midfi: {
    short: 'Mid-Fi',
    label: 'Struktural / Grayscale',
    desc: 'Layout & copy final Cakepin Barbershop dalam skala abu-abu + callout aturan bisnis.',
  },
  hifi: {
    short: 'Hi-Fi',
    label: 'Final Brand Cakepin',
    desc: 'Design system penuh Cakepin (#121212, #F6F1EA, #6E8874, #F2C9B8, Garet).',
  },
};

interface FidelitySwitcherProps {
  className?: string;
  defaultCollapsed?: boolean;
  variant?: 'compact' | 'expanded';
}

export function FidelitySwitcher({
  className = '',
  defaultCollapsed = true,
  variant = 'compact',
}: FidelitySwitcherProps) {
  const { fidelity, setFidelity } = useFidelity();
  const [isCollapsed, setIsCollapsed] = useState<boolean>(() => {
    if (variant === 'expanded') return false;
    if (typeof window === 'undefined') return defaultCollapsed;
    try {
      const saved = localStorage.getItem(COLLAPSED_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    } catch {
      // ignore
    }
    return defaultCollapsed;
  });

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(COLLAPSED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  if (variant === 'expanded') {
    return (
      <div
        role="radiogroup"
        aria-label="Design Fidelity Switcher"
        className={`fidelity-switcher grid grid-cols-3 gap-1 p-1 rounded-2xl border border-[#E4DDD3] bg-[#F6F1EA] ${className}`}
      >
        {FIDELITY_MODES.map((mode) => {
          const active = fidelity === mode;
          return (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={active}
              title={MODE_META[mode].label}
              onClick={() => setFidelity(mode)}
              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#121212] text-[#F6F1EA]'
                  : 'text-[#6F6A63] hover:text-[#121212] hover:bg-white/70'
              }`}
            >
              {MODE_META[mode].short}
            </button>
          );
        })}
      </div>
    );
  }

  if (isCollapsed) {
    return (
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-expanded={false}
        aria-label={`Ubah mode tampilan desain (saat ini ${MODE_META[fidelity].short})`}
        title={`Design Fidelity: ${MODE_META[fidelity].short} (${MODE_META[fidelity].label})`}
        className={`fidelity-switcher-trigger inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[#E4DDD3] bg-[#F6F1EA] hover:border-[#121212] text-[#121212] text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${className}`}
      >
        <Layers aria-hidden="true" className="w-3.5 h-3.5 text-[#6E8874] shrink-0" />
        <span className="tabular-nums">{MODE_META[fidelity].short}</span>
      </button>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Design Fidelity Switcher"
      className={`fidelity-switcher inline-flex items-center gap-0.5 h-9 p-1 rounded-full border border-[#E4DDD3] bg-[#F6F1EA] shrink-0 ${className}`}
    >
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-expanded={true}
        aria-label="Ciutkan Fidelity Switcher"
        title="Ciutkan switcher"
        className="w-7 h-7 rounded-full flex items-center justify-center text-[#6F6A63] hover:text-[#121212] hover:bg-white/80 transition-colors cursor-pointer shrink-0"
      >
        <ChevronRight aria-hidden="true" className="w-3.5 h-3.5" />
      </button>

      {FIDELITY_MODES.map((mode) => {
        const active = fidelity === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            title={MODE_META[mode].label}
            onClick={() => setFidelity(mode)}
            className={`h-7 px-2.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              active
                ? 'bg-[#121212] text-[#F6F1EA]'
                : 'text-[#6F6A63] hover:text-[#121212] hover:bg-white/70'
            }`}
          >
            {MODE_META[mode].short}
          </button>
        );
      })}
    </div>
  );
}

export function FidelityModeBanner({ className = '' }: { className?: string }) {
  const { fidelity, setFidelity } = useFidelity();

  if (fidelity === 'hifi') return null;

  const isLow = fidelity === 'lowfi';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fidelity-mode-banner flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-[11px] no-print ${
        isLow
          ? 'border-[1.5px] border-dashed border-[#1F2937] bg-white text-[#111827] font-mono'
          : 'border border-[#9CA3AF] bg-[#F9FAFB] text-[#1F2937]'
      } ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="px-2 py-0.5 rounded bg-[#111827] text-white font-mono text-[10px] font-bold uppercase shrink-0">
          {isLow ? 'LOW-FI WIREFRAME' : 'MID-FI STRUKTURAL'}
        </span>
        <span className="font-medium truncate">{MODE_META[fidelity].desc}</span>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {FIDELITY_MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setFidelity(mode)}
            className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer border ${
              fidelity === mode
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-white text-[#374151] border-[#9CA3AF] hover:border-[#111827]'
            }`}
          >
            {MODE_META[mode].short}
          </button>
        ))}
      </div>
    </div>
  );
}

interface FidelityAnnotationProps {
  epic: string;
  screen?: string;
  lowfiLabel: string;
  midfiNote: string;
  className?: string;
}

export function FidelityAnnotation({
  epic,
  screen,
  lowfiLabel,
  midfiNote,
  className = '',
}: FidelityAnnotationProps) {
  const { fidelity } = useFidelity();

  if (fidelity === 'hifi') return null;

  if (fidelity === 'lowfi') {
    return (
      <div
        className={`fidelity-lowfi-badge inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-md border-[1.5px] border-dashed border-[#374151] bg-[#F3F4F6] text-[#111827] font-mono text-[10px] font-bold tracking-tight no-print ${className}`}
      >
        <span className="px-1.5 py-0.5 bg-[#111827] text-white rounded text-[9px]">
          {screen ? `${epic} · ${screen}` : epic}
        </span>
        <span>{lowfiLabel}</span>
      </div>
    );
  }

  return (
    <div
      className={`fidelity-midfi-callout flex items-start gap-2 px-3 py-1.5 rounded-lg border border-[#9CA3AF] border-l-[3px] border-l-[#1F2937] bg-[#F9FAFB] text-[#1F2937] text-[11px] leading-snug no-print ${className}`}
    >
      <span className="font-mono text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#E5E7EB] text-[#111827] shrink-0">
        {screen ? `${epic}/${screen}` : epic}
      </span>
      <span className="font-medium">{midfiNote}</span>
    </div>
  );
}
