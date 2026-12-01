import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { Lottie } from 'lottie-react';
import { motion } from 'motion/react';
import { createFinanceFeatureLottie } from '../assets/featureLottie';
import { fmDigits } from '../utils/accounting';

gsap.registerPlugin(ScrollTrigger);

function readThemePalette() {
  if (typeof window === 'undefined') {
    return { h1: '#17315C', gold: '#FFD60A', inHex: '#1A5FB4', outHex: '#B3402A' };
  }
  const st = getComputedStyle(document.documentElement);
  return {
    h1: st.getPropertyValue('--h1').trim() || st.getPropertyValue('--hero').trim() || '#17315C',
    gold: st.getPropertyValue('--gold').trim() || '#FFD60A',
    inHex: st.getPropertyValue('--in').trim() || '#1A5FB4',
    outHex: st.getPropertyValue('--out').trim() || '#B3402A',
  };
}

export function useLenisSmoothScroll(enabled: boolean, deps: unknown[] = []) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      lenisRef.current?.resize();
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return lenisRef;
}

interface ScrollRevealWordsProps {
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'p' | 'div' | 'span';
  stagger?: number;
  delay?: number;
  immediate?: boolean;
}

/**
 * Animates sentences, headings, and numbers word-by-word using GSAP + ScrollTrigger.
 */
export const ScrollRevealWords: React.FC<ScrollRevealWordsProps> = ({
  text,
  className = '',
  as: Tag = 'span',
  stagger = 0.035,
  delay = 0,
  immediate = false,
}) => {
  const rootRef = useRef<HTMLElement | null>(null);
  const words = String(text ?? '').split(/(\s+)/);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const wordEls = el.querySelectorAll<HTMLElement>('[data-word]');
    if (!wordEls.length) return;

    const ctx = gsap.context(() => {
      if (immediate) {
        gsap.fromTo(
          wordEls,
          { opacity: 0, y: 10 },
          {
            opacity: 1,
            y: 0,
            duration: 0.42,
            stagger,
            delay,
            ease: 'power3.out',
            clearProps: 'transform',
          }
        );
      } else {
        gsap.fromTo(
          wordEls,
          { opacity: 0, y: 12 },
          {
            opacity: 1,
            y: 0,
            duration: 0.45,
            stagger,
            delay,
            ease: 'power3.out',
            clearProps: 'transform',
            scrollTrigger: {
              trigger: el,
              start: 'top 94%',
              once: true,
            },
          }
        );
      }
    }, el);

    return () => ctx.revert();
  }, [text, stagger, delay, immediate]);

  return (
    <Tag
      ref={rootRef as React.RefObject<never>}
      className={className}
    >
      {words.map((token, idx) =>
        /^\s+$/.test(token) ? (
          <React.Fragment key={idx}>{token}</React.Fragment>
        ) : (
          <span
            key={idx}
            data-word
            className="inline-block will-change-transform"
          >
            {token}
          </span>
        )
      )}
    </Tag>
  );
};

const NominalScopeContext = createContext<string>('root');

export const NominalAnimScope: React.FC<{
  scope: string;
  children: React.ReactNode;
}> = ({ scope, children }) => {
  const parentScope = useContext(NominalScopeContext);
  const fullScope = `${parentScope}:${scope}`;
  return (
    <NominalScopeContext.Provider value={fullScope}>
      {children}
    </NominalScopeContext.Provider>
  );
};

interface AnimNominalProps {
  text: string | number;
  className?: string;
  style?: React.CSSProperties;
  delay?: number;
  stepMs?: number;
}

/**
 * Animates monetary/nominal figures digit-by-digit whenever the user switches menu or sheet.
 */
export const AnimNominal: React.FC<AnimNominalProps> = ({
  text,
  className = '',
  style,
  delay = 0,
  stepMs = 28,
}) => {
  const scopeKey = useContext(NominalScopeContext);
  const str = String(text ?? '');

  // Split leading non-digit label/currency prefix (e.g. "Rp ", "-Rp ", "Sisa Rp ") from numeric body
  const firstDigitIdx = str.search(/[0-9]/);
  const prefix = firstDigitIdx > 0 ? str.slice(0, firstDigitIdx) : '';
  const body = firstDigitIdx >= 0 ? str.slice(firstDigitIdx) : str;

  let digitCount = 0;

  return (
    <span
      key={scopeKey}
      aria-label={str}
      className={`inline-block ${className}`}
      style={style}
    >
      {prefix && (
        <span
          aria-hidden="true"
          className="nominal-digit whitespace-pre"
          style={{ animationDelay: `${delay}ms` }}
        >
          {prefix}
        </span>
      )}
      {Array.from(body).map((ch, idx) => {
        if (ch === ' ') {
          return (
            <span key={idx} aria-hidden="true" className="whitespace-pre">
              {' '}
            </span>
          );
        }
        const isDigit = ch >= '0' && ch <= '9';
        const charDelay = isDigit
          ? delay + ++digitCount * stepMs
          : delay + Math.max(0, digitCount) * stepMs + Math.round(stepMs * 0.35);
        return (
          <span
            key={idx}
            aria-hidden="true"
            className="nominal-digit"
            style={{ animationDelay: `${charDelay}ms` }}
          >
            {ch}
          </span>
        );
      })}
    </span>
  );
};

interface FeatureLottieAnimProps {
  className?: string;
  speed?: number;
}

/**
 * Slow-looping Lottie animation for feature showcase sections, harmonized with active theme colors.
 */
export const FeatureLottieAnim: React.FC<FeatureLottieAnimProps> = ({
  className = 'w-16 h-16',
  speed = 0.42,
}) => {
  const [palette, setPalette] = useState(() => readThemePalette());
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    const sync = () => setPalette(readThemePalette());
    window.addEventListener('keu-theme-change', sync);
    sync();
    return () => window.removeEventListener('keu-theme-change', sync);
  }, []);

  const animationData = useMemo(
    () => createFinanceFeatureLottie(palette.h1, palette.gold, palette.inHex),
    [palette.h1, palette.gold, palette.inHex]
  );

  return (
    <div className={`shrink-0 pointer-events-none select-none ${className}`} aria-hidden="true">
      <Lottie
        src={animationData}
        loop={!prefersReduced}
        autoplay={!prefersReduced}
        speed={speed}
        className="w-full h-full"
      />
    </div>
  );
};

interface AmbientIconLoopProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

/**
 * Gentle continuous floating & micro-tilt loop for feature icons and badges.
 */
export const AmbientIconLoop: React.FC<AmbientIconLoopProps> = ({
  children,
  delay = 0,
  className = '',
}) => {
  return (
    <motion.span
      animate={{ y: [0, -2.5, 0], rotate: [0, 3, -2, 0] }}
      transition={{
        duration: 3.6,
        repeat: Infinity,
        ease: 'easeInOut',
        delay,
      }}
      className={`inline-flex items-center justify-center ${className}`}
    >
      {children}
    </motion.span>
  );
};

interface MotionCardProps {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  delay?: number;
  hover?: boolean;
  glowBorder?: boolean;
  onClick?: () => void;
}

export const MotionCard: React.FC<MotionCardProps> = ({
  children,
  className = '',
  style,
  delay = 0,
  hover = true,
  glowBorder = true,
  onClick,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={hover ? { y: -2, transition: { duration: 0.16, ease: [0.16, 1, 0.3, 1] } } : undefined}
      whileTap={onClick ? { scale: 0.99 } : undefined}
      onClick={onClick}
      style={{
        backgroundColor: 'var(--card)',
        borderColor: 'var(--line)',
        ...style,
      }}
      className={`atelier-card ${glowBorder ? 'moving-border-card' : ''} p-4 sm:p-5 mb-3.5 transition-shadow ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </motion.div>
  );
};

interface NumericInputProps {
  value: string; // digits-only string, e.g. "25000000"
  onChangeDigits: (digits: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  id?: string;
  ariaLabel?: string;
}

/**
 * Bug-free unlimited-digit Indonesian currency numeric input.
 * Formats with thousand dots (e.g. 25.000.000) and preserves all digits beyond 4 digits.
 */
export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChangeDigits,
  placeholder = '0',
  className = '',
  disabled = false,
  autoFocus = false,
  id,
  ariaLabel,
}) => {
  const formatted = fmDigits(value || '');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const digitsOnly = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    onChangeDigits(digitsOnly);
  };

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      autoFocus={autoFocus}
      disabled={disabled}
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={formatted}
      onChange={handleChange}
      style={{
        backgroundColor: disabled ? 'var(--bg)' : 'var(--inp)',
        borderColor: 'var(--line)',
        color: 'var(--ink)',
      }}
      className={`w-full rounded-xl border px-3 py-2.5 text-right font-num text-sm outline-none transition-colors focus:border-[var(--acc)] disabled:opacity-50 ${className}`}
    />
  );
};

