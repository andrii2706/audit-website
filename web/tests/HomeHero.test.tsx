// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const globe = { play: vi.fn(), pause: vi.fn(), frame: vi.fn(), recolour: vi.fn(), destroy: vi.fn() };
vi.mock('@/components/concept/globe', () => ({ createScene: vi.fn(() => globe) }));
const motion = vi.hoisted(() => ({ added: [] as string[], scenes: [] as (() => void)[], reverted: 0 }));
vi.mock('@/components/concept/gsap', () => {
  const timeline: Record<string, () => unknown> = {};
  for (const step of ['to', 'fromTo']) timeline[step] = () => timeline;
  return {
    gsap: {
      context: (fn: () => void) => { fn(); return { revert: () => { motion.reverted++; } }; },
      matchMedia: () => ({ add: (q: string, scene: () => void) => { motion.added.push(q); motion.scenes.push(scene); } }),
      timeline: () => timeline,
    },
    ScrollTrigger: { refresh: vi.fn() },
  };
});

import HomeHero, { windowFrame } from '@/components/concept/HomeHero';

let observed: (visible: boolean) => void = () => {};
beforeEach(() => {
  observed = () => {};
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) { observed = (v) => cb([{ isIntersecting: v }]); }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

const props = { head: <h1 id="t">Title</h1>, mediaTitle: 'Copy', mediaFoot: null, labelledBy: 't' };

describe('HomeHero picture', () => {
  it('shows the canvas globe without a video', () => {
    const { container } = render(<HomeHero {...props} />);
    expect(container.querySelector('canvas.media-canvas')).not.toBeNull();
    expect(container.querySelector('video')).toBeNull();
    observed(true);
    expect(globe.play).toHaveBeenCalled();
  });

  it('plays the CMS video instead, muted and only while visible', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
    const { container } = render(<HomeHero {...props} videoSrc="http://cms.test/uploads/plant.mp4" />);
    const video = container.querySelector('video.media-video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('http://cms.test/uploads/plant.mp4');
    expect(video.muted).toBe(true);
    expect(video.hasAttribute('playsinline')).toBe(true);
    expect(container.querySelector('canvas')).toBeNull();
    observed(true);
    expect(play).toHaveBeenCalled();
    observed(false);
    expect(pause).toHaveBeenCalled();
  });

  const photoProps = { ...props, videoSrc: 'http://cms.test/uploads/plant.mp4', imageSrc: 'http://cms.test/uploads/handshake.jpg' };

  it('shows the CMS photo instead of the video, with nothing to play', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const { container } = render(<HomeHero {...photoProps} imageRatio={734 / 1195} />);
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('canvas')).toBeNull();
    observed(true);
    expect(play).not.toHaveBeenCalled();
    expect(globe.play).not.toHaveBeenCalled();
  });

  it('lays the sharp photo as a card on a blurred copy of itself, both in one container the scene counter-scales', () => {
    const { container } = render(<HomeHero {...photoProps} imageRatio={734 / 1195} />);
    const layers = container.querySelector('.media > .media-photo')!;
    const fill = layers.querySelector('img.media-photo-fill') as HTMLImageElement;
    const card = layers.querySelector('.media-photo-card > img') as HTMLImageElement;
    expect([fill, card].map((img) => img.getAttribute('src'))).toEqual([photoProps.imageSrc, photoProps.imageSrc]);
    expect([fill, card].map((img) => img.getAttribute('alt'))).toEqual(['', '']);
    expect([fill, card].map((img) => img.getAttribute('loading'))).toEqual(['eager', 'eager']);
    expect(card.getAttribute('fetchpriority')).toBe('high');
  });

  it('sizes the card by the photo\'s own aspect ratio from the CMS', () => {
    const { container } = render(<HomeHero {...photoProps} imageRatio={0.5} />);
    const media = container.querySelector<HTMLElement>('.media')!;
    expect(media.className).toBe('media media--photo');
    expect(media.style.getPropertyValue('--photo-ratio')).toBe('0.5');
  });

  it('contains the photo when its size is unknown', () => {
    const { container } = render(<HomeHero {...photoProps} imageRatio={null} />);
    const media = container.querySelector<HTMLElement>('.media')!;
    expect(media.className).toBe('media media--photo media--photo-fit');
    expect(media.style.getPropertyValue('--photo-ratio')).toBe('');
  });

  it('leaves the video window as it was: no photo layers, no photo modifiers', () => {
    const { container } = render(<HomeHero {...props} videoSrc="http://cms.test/uploads/plant.mp4" imageRatio={0.5} />);
    const media = container.querySelector<HTMLElement>('.media')!;
    expect(media.className).toBe('media');
    expect(media.getAttribute('style')).toBeNull();
    expect(container.querySelector('.media-photo')).toBeNull();
  });

  it('keeps the video when there is no photo', () => {
    const { container } = render(<HomeHero {...props} videoSrc="http://cms.test/uploads/plant.mp4" imageSrc={null} />);
    expect(container.querySelector('video.media-video')).not.toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('starts on the first scroll or tap when the browser refused to autoplay; and once loaded', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValueOnce(new Error('NotAllowedError')).mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'paused', 'get').mockReturnValue(true);
    const { container, unmount } = render(<HomeHero {...props} videoSrc="http://cms.test/uploads/plant.mp4" />);
    observed(true);
    await Promise.resolve(); await Promise.resolve();
    expect(play).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('scroll'));
    expect(play).toHaveBeenCalledTimes(2);
    window.dispatchEvent(new Event('scroll')); // listeners are gone after the retry
    expect(play).toHaveBeenCalledTimes(2);
    container.querySelector('video')!.dispatchEvent(new Event('canplay'));
    expect(play).toHaveBeenCalledTimes(3);
    unmount();
  });
});

describe('hero window (windowFrame)', () => {
  const box = { width: 1000, height: 500, dot: 10, top: 300, left: 495 };
  it('is the dot under the heading at rest and the whole stage when open; the picture is never stretched', () => {
    expect(windowFrame(box, 0)).toEqual({ box: 'translate3d(495px, 300px, 0) scale(0.01, 0.02)', content: 'scale(100, 50)' });
    expect(windowFrame(box, 1)).toEqual({ box: 'translate3d(0px, 0px, 0) scale(1, 1)', content: 'scale(1, 1)' });
    const half = windowFrame(box, 0.5);
    expect(half.box).toBe('translate3d(247.5px, 150px, 0) scale(0.505, 0.51)');
  });
});

describe('the pinned scene', () => {
  it('counter-scales the photo\'s container like the shade, so neither layer is stretched', async () => {
    motion.scenes.length = 0;
    const { container } = render(<HomeHero {...props} imageSrc="/hero.jpg" imageRatio={0.6} />);
    await vi.waitFor(() => expect(motion.scenes).toHaveLength(1));
    motion.scenes[0]();
    const photo = container.querySelector<HTMLElement>('.media-photo')!;
    expect(photo.style.transform).toMatch(/^scale\(/);
    expect(photo.style.transform).toBe(container.querySelector<HTMLElement>('.media-shade')!.style.transform);
  });
});

describe('GSAP is loaded lazily', () => {
  it('sets up the pinned scene once GSAP has loaded, and reverts it on unmount', async () => {
    motion.added.length = 0;
    motion.reverted = 0;
    const { unmount } = render(<HomeHero head={<h1>H</h1>} mediaTitle="T" mediaFoot="F" labelledBy="h" videoSrc="/v.mp4" />);
    await vi.waitFor(() => expect(motion.added).toContain('(min-height: 500px) and (prefers-reduced-motion: no-preference)'));
    unmount();
    expect(motion.reverted).toBe(1);
  });
});
