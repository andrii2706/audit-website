'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { createScene, type Scene } from './globe';
import { PIN, THEME_EVENT } from './events';
import { useScrollScene, type Motion } from './scroll-scene';
import './hero.css';
import './hero-media.css';

type Props = {
  head: ReactNode; mediaTitle: ReactNode; mediaFoot: ReactNode; labelledBy: string; videoSrc?: string | null; imageSrc?: string | null;
  /** The photo's width / height (from its Strapi file); without it the sharp photo is contained in the window. */
  imageRatio?: number | null;
};

/** What plays in the hero window: the canvas globe or the client's video (a still photo plays nothing). */
type Player = Pick<Scene, 'play' | 'pause'> & Partial<Pick<Scene, 'recolour' | 'destroy'>>;

/** The window at rest (as on fintexinc.com): a dot this big (px), `DOT_GAP` below the heading; same in hero-media.css. */
const DOT = 16;
const DOT_GAP = 40;

/** Where the window is and how big, in px: the dot at rest, the whole stage when open. */
type WindowBox = { width: number; height: number; dot: number; top: number; left: number };

/**
 * The window's CSS transforms at opening progress `p` (0 = the dot, 1 = the whole stage). The box is scaled from the
 * dot to the stage; the picture inside is scaled back by the same factors, so the window reveals it at its real size
 * instead of stretching it. Transforms only: no repaint of the video while scrolling.
 */
export function windowFrame(box: WindowBox, p: number): { box: string; content: string } {
  const sx = (box.dot + (box.width - box.dot) * p) / box.width;
  const sy = (box.dot + (box.height - box.dot) * p) / box.height;
  return {
    box: `translate3d(${box.left * (1 - p)}px, ${box.top * (1 - p)}px, 0) scale(${sx}, ${sy})`,
    content: `scale(${1 / sx}, ${1 / sy})`,
  };
}

/** The pinned opening of the hero (see HomeHero). Returns the cleanup that puts the static markup back. */
function openingScene({ gsap }: Motion, hero: HTMLElement): () => void {
  const headEl = hero.querySelector<HTMLElement>('[data-hero-head]')!;
  const stage = hero.querySelector<HTMLElement>('[data-hero-stage]')!;
  const media = stage.querySelector<HTMLElement>('[data-media]')!;
  const inner = [...media.querySelectorAll<HTMLElement>('.media-photo, .media-video, .media-canvas, .media-shade, .media-in')];
  const copy = media.querySelector<HTMLElement>('.media-in');
  hero.classList.add('hero--scene');
  const box: WindowBox = { width: 1, height: 1, dot: DOT, top: 0, left: 0 };
  const progress = { p: 0 };
  const measure = () => {
    box.width = stage.clientWidth || window.innerWidth;
    box.height = stage.clientHeight || window.innerHeight;
    box.top = headEl.offsetHeight + DOT_GAP;
    box.left = (box.width - box.dot) / 2;
    if (copy) copy.style.transformOrigin = `${box.width / 2 - copy.offsetLeft}px ${box.height / 2 - copy.offsetTop}px`;
  };
  const render = () => {
    const frame = windowFrame(box, progress.p);
    media.style.transform = frame.box;
    inner.forEach((el) => { el.style.transform = frame.content; });
    stage.style.setProperty('--p', String(progress.p));
  };
  measure();
  render();
  const timeline = gsap
    .timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: hero, start: 'top top', end: '+=100%', scrub: 0.5, pin: true, anticipatePin: 1, invalidateOnRefresh: true,
        onRefresh: () => { measure(); render(); },
      },
    })
    .to(progress, { p: 1, duration: 1, onUpdate: render }, 0)
    .to(headEl, { autoAlpha: 0, yPercent: -12, duration: 0.55 }, 0);
  const title = hero.querySelector('.media-title');
  if (title) timeline.fromTo(title, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.5);
  timeline.to({}, { duration: 0.35 });
  return () => {
    hero.classList.remove('hero--scene');
    [media, ...inner].forEach((el) => { el.style.transform = ''; el.style.transformOrigin = ''; });
    stage.style.removeProperty('--p');
  };
}

/**
 * Pinned scenes add height after the browser has already jumped to /uk#estimate etc.: once every trigger on the page
 * exists (next frame), recalculate and jump to the anchor again.
 */
function jumpToAnchorAgain({ ScrollTrigger }: Motion) {
  const hash = window.location.hash.slice(1);
  if (!hash) return;
  requestAnimationFrame(() => {
    ScrollTrigger.refresh();
    document.getElementById(decodeURIComponent(hash))?.scrollIntoView();
  });
}

/** `.media` modifiers for the photo layout (hero-media.css): a card at the photo's own ratio, or contained without one. */
function mediaClassName(imageSrc?: string | null, imageRatio?: number | null): string {
  if (!imageSrc) return 'media';
  return imageRatio ? 'media media--photo' : 'media media--photo media--photo-fit';
}

/**
 * The client's photo is a small portrait (design 10.12.2026): stretched over a landscape screen it blurs, so a blurred,
 * darkened copy fills the window and the sharp photo stands on it as a card (hero-media.css). One container, so the
 * scene counter-scales both layers together. Plain <img>s like the <video>: the window's transforms size them, not
 * next/image. Decorative, above the fold; the second copy is the same, already requested URL.
 */
function HeroPhoto({ src }: { src: string }) {
  return (
    <div className="media-photo" data-media-image>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="media-photo-fill" src={src} alt="" loading="eager" decoding="async" />
      <div className="media-photo-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" loading="eager" fetchPriority="high" decoding="async" />
      </div>
    </div>
  );
}

/**
 * Home hero (as on fintexinc.com, client 07.12.2026: «з крапочки … відос збільшується до великого»): under the headline
 * sits a dot — a 16px window into a moving picture. While the visitor scrolls, the section stays pinned, the window
 * opens from that dot to the whole screen, the headline fades and its white copy rises over the picture. The picture is the photo uploaded in the CMS
 * (Homepage → heroImage, client 09.12.2026: «ця фотка має бути замість відео на заставці»; a sharp card on a blurred
 * copy of itself, the copy over the card's upper part — see HeroPhoto), else the video
 * (Homepage → heroVideo), else the canvas globe (globe.ts); a video or the globe plays in the small window too, only
 * while visible. The window grows with transforms only (the box scaled, the picture counter-scaled to its real size, so the
 * window reveals it rather than zooming it) — no clip-path, which repainted the 1080p video every frame and stuttered
 * («відео дуже багує»). Before hydration the dot is drawn by CSS at the same place; on short windows and under reduced
 * motion: the headline, then the picture as a square card.
 */
export default function HomeHero({ head, mediaTitle, mediaFoot, labelledBy, videoSrc, imageSrc, imageRatio }: Props) {
  const root = useRef<HTMLElement>(null);
  const scene = useRef<Player | null>(null);
  const state = useRef({ visible: false, opened: true });
  const sync = () => (state.current.visible && state.current.opened ? scene.current?.play() : scene.current?.pause());

  useEffect(() => {
    if (imageSrc) return; // A still photo: nothing to play or pause.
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
    window.addEventListener(THEME_EVENT, recolour);
    return () => {
      stopWaiting();
      video?.removeEventListener('canplay', onCanPlay);
      io.disconnect();
      window.removeEventListener(THEME_EVENT, recolour);
      scene.current?.destroy?.();
      scene.current = null;
    };
  }, [videoSrc, imageSrc]);

  useScrollScene(root, (motion) => {
    motion.gsap.matchMedia().add(PIN, () => openingScene(motion, root.current!));
    jumpToAnchorAgain(motion);
  });

  return (
    <section ref={root} className="hero" id="top" aria-labelledby={labelledBy}>
      <div className="hero-head" data-hero-head>{head}</div>
      <div className="hero-stage" data-hero-stage>
        <div
          className={mediaClassName(imageSrc, imageRatio)}
          style={imageSrc && imageRatio ? ({ '--photo-ratio': imageRatio } as CSSProperties) : undefined}
          data-media
        >
          {imageSrc ? (
            <HeroPhoto src={imageSrc} />
          ) : videoSrc ? (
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
