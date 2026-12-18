'use client';

/** The movement of the UI design: scroll effects, reveals and counters. */
import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';

export const prefersCalm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Runs `update` on the next frame after every scroll or resize. */
export function useScroll(update: () => void) {
  const latest = useRef(update);
  latest.current = update;

  useEffect(() => {
    let frame = 0;
    const queue = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        latest.current();
      });
    };
    queue();
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
    };
  }, []);
}

/** True once the element has scrolled into view. */
export function useSeen<T extends Element>() {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        observer.disconnect();
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return [ref, seen] as const;
}

/** Rises into place when it first comes into view. */
export function Reveal({
  children,
  className = '',
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const [ref, seen] = useSeen<HTMLDivElement>();

  return (
    <div ref={ref} style={style} className={`rv ${seen ? 'in' : ''} ${className}`}>
      {children}
    </div>
  );
}

/** Counts up to the number at the start of `value`, keeping what follows ("24h", "15%"). */
export function CountUp({ value }: { value: string }) {
  const [ref, seen] = useSeen<HTMLSpanElement>();
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const match = value.match(/^(\d+)(.*)$/);
    if (!seen || !match || prefersCalm()) return;
    const [, target, suffix] = match;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = clamp((now - start) / 1200);
      setShown(`${Math.round(Number(target) * (1 - (1 - progress) ** 3))}${suffix}`);
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [seen, value]);

  return <span ref={ref}>{shown}</span>;
}

/** The gold line along the top that shows how far the page has been read. */
export function ScrollProgress() {
  const bar = useRef<HTMLDivElement>(null);

  useScroll(() => {
    const rest = document.documentElement.scrollHeight - window.innerHeight;
    if (bar.current) {
      bar.current.style.transform = `scaleX(${rest > 0 ? clamp(window.scrollY / rest) : 0})`;
    }
  });

  return (
    <div
      ref={bar}
      aria-hidden="true"
      className="fixed left-0 top-0 z-[60] h-0.5 w-full origin-left scale-x-0 bg-gold"
    />
  );
}
