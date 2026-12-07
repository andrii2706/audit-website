'use client';

import Link from 'next/link';
import Autoplay from 'embla-carousel-autoplay';
import useEmblaCarousel from 'embla-carousel-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import FadeImage from '@/components/FadeImage';
import type { Locale } from '@/i18n/config';
import Glyph from './Glyph';
import './service-carousel.css';

/**
 * `photo` = the cover URL (resolved on the server with mediaUrl), or null. Without a `slug` the slide is not a link and
 * has no button (the industries, 07.12.2026).
 */
export type CarouselService = { documentId: string; slug?: string | null; title: string; excerpt?: string | null; badge?: string | null; photo?: string | null };

const TEXT: Record<Locale, { label: string; prev: string; next: string; prevSlide: string; nextSlide: string; of: string; go: string; more: string }> = {
  uk: { label: 'Аудиторські послуги', prev: 'Попередня послуга', next: 'Наступна послуга', prevSlide: 'Попередній слайд', nextSlide: 'Наступний слайд', of: 'з', go: 'Перейти до слайда', more: 'Детальніше' },
  en: { label: 'Audit services', prev: 'Previous service', next: 'Next service', prevSlide: 'Previous slide', nextSlide: 'Next slide', of: 'of', go: 'Go to slide', more: 'Learn more' },
};

/** A slide stays this long before the next one comes by itself (client 07.12.2026: «слайдер має сам переключатись»). */
export const SLIDE_MS = 5000;

const num = (i: number) => String(i + 1).padStart(2, '0');
const focusVisible = (el: Element) => {
  try { return el.matches(':focus-visible'); } catch { return true; }
};

/**
 * Audit services as a photo slider (client 07.12.2026: «замість карточок має бути фотографія … на фотці інфа
 * скорочена і кнопка з переходом на послугу»). Each slide = the service's photo (Strapi `cover`, photos from ONUR
 * Group with their permission) under a navy gradient with the number, title, the short text (2 lines) and a
 * «Детальніше» button; the whole slide links to the service. Embla Carousel (looping) + its Autoplay plugin: drag /
 * swipe, prev–next, one dot per slide; it moves on by itself and holds while the pointer or keyboard focus is anywhere
 * on the block (client 07.12.2026: «переключання має переставати при наведенні на блок», no pause button); about two
 * slides on desktop, one with the next peeking on phones.
 * Without a photo: a navy panel with a glyph.
 */
export default function ServiceCarousel({ locale, services, label }: { locale: Locale; services: CarouselService[]; label?: string }) {
  const base = TEXT[locale] ?? TEXT.uk;
  const t = label ? { ...base, label, prev: base.prevSlide, next: base.nextSlide } : base;
  // Autoplay: every SLIDE_MS, looping; only while on screen, never under reduced motion, held while the mouse or the
  // keyboard focus is on the block (slides, dots or arrows). The plugin only keeps the timer: whether it runs is
  // decided here (`run` below), and re-applied whenever Embla re-initialises (a resize re-creates the plugin stopped —
  // that is why it used to start only after a click) or the plugin restarts itself after a drag / focus.
  const [plugins] = useState(() => [Autoplay({ delay: SLIDE_MS, playOnInit: false, stopOnInteraction: false, stopOnMouseEnter: false, stopOnFocusIn: false })]);
  const [ref, api] = useEmblaCarousel({ align: 'start', loop: true }, plugins);
  const root = useRef<HTMLDivElement>(null);
  const [wanted, setWanted] = useState(false); // false under reduced motion
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [snaps, setSnaps] = useState<number[]>([]);
  const [selected, setSelected] = useState(0);
  const [can, setCan] = useState({ prev: false, next: false });

  const sync = useCallback(() => {
    if (!api) return;
    setSnaps(api.scrollSnapList());
    setSelected(api.selectedScrollSnap());
    setCan({ prev: api.canScrollPrev(), next: api.canScrollNext() });
  }, [api]);

  useEffect(() => {
    if (!api) return;
    const id = setTimeout(sync, 0); // deferred like NavProgress (no synchronous setState in an effect)
    api.on('select', sync).on('reInit', sync);
    return () => {
      clearTimeout(id);
      api.off('select', sync).off('reInit', sync);
    };
  }, [api, sync]);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const id = setTimeout(() => setWanted(!reduce), 0);
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return () => clearTimeout(id);
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => { clearTimeout(id); io.disconnect(); };
  }, []);

  const run = wanted && visible && !hovered && !focused;
  useEffect(() => {
    if (!api) return;
    const apply = () => {
      const ap = api.plugins()?.autoplay;
      if (!ap) return;
      if (run) { if (!ap.isPlaying()) ap.play(); } else ap.stop();
    };
    // The plugin flags itself as playing only after this event, so stop it a tick later.
    const veto = () => { if (!run) queueMicrotask(() => api.plugins()?.autoplay?.stop()); };
    apply();
    api.on('reInit', apply).on('autoplay:play', veto);
    return () => { api.off('reInit', apply).off('autoplay:play', veto); };
  }, [api, run]);

  if (!services.length) return null;
  const n = services.length;

  return (
    <div
      ref={root}
      className="scar"
      role="region"
      aria-roledescription="carousel"
      aria-label={t.label}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHovered(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHovered(false); }}
      // Keyboard focus only: a mouse click on an arrow leaves the focus on it, and that must not keep the slider held.
      onFocus={(e) => { if (focusVisible(e.target)) setFocused(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}
    >
      <div className="scar-viewport" ref={ref}>
        <ul className="scar-track">
          {services.map((s, i) => (
            <li key={s.documentId} className="scar-slide" role="group" aria-roledescription="slide" aria-label={`${i + 1} ${t.of} ${n}: ${s.title}`}>
              {s.slug ? (
                <Link className="scar-card" href={`/${locale}/services/${s.slug}`}>
                  <Slide s={s} i={i} n={n} more={t.more} />
                </Link>
              ) : (
                <div className="scar-card scar-static">
                  <Slide s={s} i={i} n={n} more={t.more} />
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="scar-controls">
        <div className="scar-dots">
          {snaps.map((_, i) => (
            <button
              key={i}
              type="button"
              className="scar-dot"
              aria-label={`${t.go} ${i + 1} ${t.of} ${snaps.length}`}
              aria-current={i === selected ? 'true' : undefined}
              onClick={() => api?.scrollTo(i)}
            />
          ))}
        </div>
        <div className="scar-arrows">
          <button type="button" className="scar-arrow" aria-label={t.prev} disabled={!can.prev} onClick={() => api?.scrollPrev()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
          </button>
          <button type="button" className="scar-arrow" aria-label={t.next} disabled={!can.next} onClick={() => api?.scrollNext()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </div>
    </div>
  );
}

/** What a slide shows: the photo (or a navy panel with a glyph), number, badge, title, short text, button (links only). */
function Slide({ s, i, n, more }: { s: CarouselService; i: number; n: number; more: string }) {
  return (
    <>
      <span className={s.photo ? 'scar-photo skeleton' : 'scar-photo scar-nophoto'} aria-hidden="true">
        {s.photo ? (
          <FadeImage src={s.photo} alt="" fill sizes="(max-width: 640px) 90vw, (max-width: 1024px) 62vw, 620px" className="object-cover" />
        ) : (
          <Glyph i={i} className="scar-glyph" />
        )}
      </span>
      <span className="scar-shade" aria-hidden="true" />
      <span className="scar-top">
        <span className="mono scar-num">{num(i)} / {num(n - 1)}</span>
        {s.badge && <span className="badge badge-lime">{s.badge}</span>}
      </span>
      <span className="scar-body">
        <span className="scar-title">{s.title}</span>
        {s.excerpt && <span className="scar-ex">{s.excerpt}</span>}
        {s.slug && <span className="scar-btn">{more} <span aria-hidden="true">→</span></span>}
      </span>
    </>
  );
}
