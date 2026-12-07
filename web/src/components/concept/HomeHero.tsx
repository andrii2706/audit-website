'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { createScene, type Scene } from './globe';
import { gsap, PALETTE_EVENT, PIN, ScrollTrigger, useGSAP } from './gsap';
import './hero.css';
import './hero-media.css';

type Props = { head: ReactNode; mediaTitle: ReactNode; mediaFoot: ReactNode; labelledBy: string; videoSrc?: string | null };

/** What plays in the hero window: the canvas globe or the client's video. */
type Player = Pick<Scene, 'play' | 'pause'> & Partial<Pick<Scene, 'recolour' | 'destroy'>>;

/** The window at rest (as on fintexinc.com): a dot this big (px), `DOT_GAP` below the heading; same in hero-media.css. */
const DOT = 16;
const DOT_GAP = 40;

/**
 * Home hero (as on fintexinc.com, client 07.12.2026: «з крапочки … відос збільшується до великого»): under the headline
 * sits a dot — a 16px window into a moving picture. While the visitor scrolls, the section stays pinned, the window
 * opens from that dot to the whole screen, the headline fades and its white copy rises over the picture. The picture is the video uploaded in the CMS
 * (Homepage → heroVideo) or, without one, the canvas globe (globe.ts); it plays in the small window too, only while
 * visible. The window grows with transforms only (the box scaled, the picture counter-scaled to its real size, so the
 * window reveals it rather than zooming it) — no clip-path, which repainted the 1080p video every frame and stuttered
 * («відео дуже багує»). Before hydration the dot is drawn by CSS at the same place; on short windows and under reduced
 * motion: the headline, then the picture as a square card.
 */
export default function HomeHero({ head, mediaTitle, mediaFoot, labelledBy, videoSrc }: Props) {
  const root = useRef<HTMLElement>(null);
  const scene = useRef<Player | null>(null);
  const state = useRef({ visible: false, opened: true });
  const sync = () => (state.current.visible && state.current.opened ? scene.current?.play() : scene.current?.pause());

  useEffect(() => {
    const el = root.current!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const video = el.querySelector<HTMLVideoElement>('[data-media-video]');
    const target: Element = video ?? el.querySelector<HTMLCanvasElement>('[data-media-canvas]')!;
    const gestures = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'] as const;
    let waiting = false;
    const retry = () => {
      stopWaiting();
      if (state.current.visible && state.current.opened && video?.paused) video.play().catch(() => {});
    };
    const stopWaiting = () => {
      waiting = false;
      gestures.forEach((g) => window.removeEventListener(g, retry));
    };
    const onCanPlay = () => sync();
    if (video) {
      // Reduced motion: the first frame stays as a still picture. When the browser refuses to start it by itself
      // (energy saver, autoplay settings), it starts on the visitor's first scroll / tap / key (07.12.2026: «відео не
      // працює при скролі»).
      scene.current = {
        play: () => {
          if (reduce || !video.paused) return;
          video.play().catch(() => {
            if (waiting) return;
            waiting = true;
            gestures.forEach((g) => window.addEventListener(g, retry, { passive: true }));
          });
        },
        pause: () => video.pause(),
      };
      // Not loaded yet when it came into view: start as soon as it can.
      video.addEventListener('canplay', onCanPlay);
    } else {
      const globe = createScene(target as HTMLCanvasElement, reduce);
      globe.frame();
      scene.current = globe;
    }
    // threshold 0: at rest only the 16px dot of the full-size picture is visible.
    const io = new IntersectionObserver(([en]) => { state.current.visible = en.isIntersecting; sync(); }, { threshold: 0 });
    io.observe(target);
    const recolour = () => scene.current?.recolour?.();
    window.addEventListener(PALETTE_EVENT, recolour);
    return () => {
      stopWaiting();
      video?.removeEventListener('canplay', onCanPlay);
      io.disconnect();
      window.removeEventListener(PALETTE_EVENT, recolour);
      scene.current?.destroy?.();
      scene.current = null;
    };
  }, [videoSrc]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(PIN, () => {
        const hero = root.current!;
        const headEl = hero.querySelector<HTMLElement>('[data-hero-head]')!;
        const stage = hero.querySelector<HTMLElement>('[data-hero-stage]')!;
        const media = stage.querySelector<HTMLElement>('[data-media]')!;
        const layers = [...media.querySelectorAll<HTMLElement>('.media-video, .media-canvas, .media-shade')];
        const copy = media.querySelector<HTMLElement>('.media-in');
        hero.classList.add('hero--scene');
        const box = { W: 1, H: 1, S: DOT, top: 0, left: 0 };
        const at = { p: 0 };
        const measure = () => {
          box.W = stage.clientWidth || window.innerWidth;
          box.H = stage.clientHeight || window.innerHeight;
          box.top = headEl.offsetHeight + DOT_GAP;
          box.left = (box.W - box.S) / 2;
          if (copy) copy.style.transformOrigin = `${box.W / 2 - copy.offsetLeft}px ${box.H / 2 - copy.offsetTop}px`;
        };
        const apply = () => {
          const { p } = at;
          const { W, H, S } = box;
          const sx = (S + (W - S) * p) / W;
          const sy = (S + (H - S) * p) / H;
          media.style.transform = `translate3d(${box.left * (1 - p)}px, ${box.top * (1 - p)}px, 0) scale(${sx}, ${sy})`;
          const counter = `scale(${1 / sx}, ${1 / sy})`;
          layers.forEach((l) => { l.style.transform = counter; });
          if (copy) copy.style.transform = `scale(${1 / sx}, ${1 / sy})`;
          stage.style.setProperty('--p', String(p));
        };
        measure();
        apply();
        const tl = gsap
          .timeline({
            defaults: { ease: 'none' },
            scrollTrigger: {
              trigger: hero, start: 'top top', end: '+=100%', scrub: 0.5, pin: true, anticipatePin: 1, invalidateOnRefresh: true,
              onRefresh: () => { measure(); apply(); },
            },
          })
          .to(at, { p: 1, duration: 1, onUpdate: apply }, 0)
          .to(headEl, { autoAlpha: 0, yPercent: -12, duration: 0.55 }, 0);
        const title = hero.querySelector('.media-title');
        if (title) tl.fromTo(title, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.5);
        tl.to({}, { duration: 0.35 });
        return () => {
          hero.classList.remove('hero--scene');
          [media, ...layers, ...(copy ? [copy] : [])].forEach((el) => { el.style.transform = ''; el.style.transformOrigin = ''; });
          stage.style.removeProperty('--p');
        };
      });
      // Pinned scenes add height after the browser has already jumped to /uk#estimate etc.: once every trigger on the
      // page exists (next frame), recalculate and jump to the anchor again.
      const hash = window.location.hash.slice(1);
      if (hash) {
        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
          document.getElementById(decodeURIComponent(hash))?.scrollIntoView();
        });
      }
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section ref={root} className="hero" id="top" aria-labelledby={labelledBy}>
      <div className="hero-head" data-hero-head>{head}</div>
      <div className="hero-stage" data-hero-stage>
        <div className="media" data-media>
          {videoSrc ? (
            <video className="media-video" data-media-video src={videoSrc} muted loop playsInline preload="metadata" aria-hidden="true" />
          ) : (
            <canvas className="media-canvas" data-media-canvas aria-hidden="true" />
          )}
          <div className="media-shade" aria-hidden="true" />
          <div className="wrap media-in">
            <p className="display media-title" aria-hidden="true">{mediaTitle}</p>
            <div className="media-foot">{mediaFoot}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
