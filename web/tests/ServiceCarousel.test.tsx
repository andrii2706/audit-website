// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ServiceCarousel from '@/components/concept/ServiceCarousel';

// eslint-disable-next-line @next/next/no-img-element -- test stand-in for next/image
vi.mock('@/components/FadeImage', () => ({ default: ({ src }: { src: string }) => <img src={src} alt="" /> }));
vi.mock('next/link', () => ({
  default: ({ href, children, ...p }: { href: string; children: React.ReactNode; className?: string }) => <a href={href} {...p}>{children}</a>,
}));

/** A stand-in for Embla's API: 3 snaps, events, the calls the component makes. */
type Handler = () => void;
const fake = vi.hoisted(() => ({ api: null as null | Record<string, unknown> }));
function makeApi() {
  const handlers: Record<string, Handler[]> = {};
  let snap = 0;
  const api = {
    scrollSnapList: () => [0, 0.5, 1],
    selectedScrollSnap: () => snap,
    canScrollPrev: () => snap > 0,
    canScrollNext: () => snap < 2,
    on(ev: string, h: Handler) { (handlers[ev] ??= []).push(h); return api; },
    off(ev: string, h: Handler) { handlers[ev] = (handlers[ev] ?? []).filter((x) => x !== h); return api; },
    go(i: number) { snap = i; (handlers.select ?? []).forEach((h) => h()); },
    playing: false,
    autoplay: {
      play: vi.fn(() => { api.playing = true; }),
      stop: vi.fn(() => { api.playing = false; }),
      isPlaying: () => api.playing,
    },
    emit(ev: string) { (handlers[ev] ?? []).forEach((h) => h()); },
    plugins() { return { autoplay: api.autoplay }; },
    scrollTo: vi.fn((i: number) => api.go(i)),
    scrollNext: vi.fn(() => api.go(Math.min(2, snap + 1))),
    scrollPrev: vi.fn(() => api.go(Math.max(0, snap - 1))),
    handlers,
  };
  return api;
}
vi.mock('embla-carousel-react', () => ({ default: () => [() => {}, fake.api] }));
vi.mock('embla-carousel-autoplay', () => ({ default: (o: unknown) => ({ name: 'autoplay', options: o }) }));

let observe: ((visible: boolean) => void) | null = null;
let reduce = false;

const services = ['Обов’язковий аудит', 'Ініціативний аудит', 'Огляд проміжної фінансової звітності', 'Надання впевненості'].map((title, i) => ({
  documentId: `d${i}`, slug: `s${i}`, title, excerpt: `Опис ${i}`, badge: i === 0 ? 'Зокрема ПСІ' : null, photo: i < 3 ? `https://cms.test/uploads/p${i}.jpg` : null,
}));

beforeEach(() => {
  fake.api = makeApi();
  reduce = false;
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: reduce && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
  // jsdom has no PointerEvent: without it fireEvent drops pointerType.
  if (typeof window.PointerEvent === 'undefined') {
    vi.stubGlobal('PointerEvent', class extends MouseEvent {
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerType = init.pointerType ?? ''; }
    });
  }
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: (e: { isIntersecting: boolean }[]) => void) { observe = (v) => cb([{ isIntersecting: v }]); }
    observe() {}
    disconnect() {}
  });
});
afterEach(() => { vi.unstubAllGlobals(); observe = null; });

const mount = async (locale: 'uk' | 'en' = 'uk') => {
  vi.useFakeTimers();
  const r = render(<ServiceCarousel locale={locale} services={services} />);
  await act(async () => { vi.runAllTimers(); });
  vi.useRealTimers();
  return r;
};

describe('<ServiceCarousel>', () => {
  it('renders every service as a link card in a labelled carousel', async () => {
    await mount();
    expect(screen.getByRole('region', { name: 'Аудиторські послуги' }).getAttribute('aria-roledescription')).toBe('carousel');
    const slides = screen.getAllByRole('group');
    expect(slides.map((s) => s.getAttribute('aria-label'))).toEqual([
      '1 з 4: Обов’язковий аудит', '2 з 4: Ініціативний аудит', '3 з 4: Огляд проміжної фінансової звітності', '4 з 4: Надання впевненості',
    ]);
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/uk/services/s0', '/uk/services/s1', '/uk/services/s2', '/uk/services/s3']);
    expect(screen.getByText('Зокрема ПСІ')).toBeTruthy();
    // Photo slides; a service without a photo gets the navy panel.
    expect([...document.querySelectorAll('.scar-photo img')].map((im) => im.getAttribute('src'))).toEqual(['https://cms.test/uploads/p0.jpg', 'https://cms.test/uploads/p1.jpg', 'https://cms.test/uploads/p2.jpg']);
    expect(document.querySelectorAll('.scar-nophoto')).toHaveLength(1);
    expect(screen.getAllByText('Детальніше')).toHaveLength(4);
    expect(screen.getByText('01 / 04')).toBeTruthy();
  });
  it('one dot per snap; dots and arrows move it, the ends disable the arrows', async () => {
    await mount();
    const api = fake.api as ReturnType<typeof makeApi>;
    const dots = screen.getAllByRole('button', { name: /Перейти до слайда/ });
    expect(dots).toHaveLength(3);
    expect(dots[0].getAttribute('aria-current')).toBe('true');
    const prev = screen.getByRole('button', { name: 'Попередня послуга' }) as HTMLButtonElement;
    const next = screen.getByRole('button', { name: 'Наступна послуга' }) as HTMLButtonElement;
    expect(prev.disabled).toBe(true);
    act(() => { fireEvent.click(next); });
    expect(api.scrollNext).toHaveBeenCalled();
    expect(dots[1].getAttribute('aria-current')).toBe('true');
    expect(prev.disabled).toBe(false);
    act(() => { fireEvent.click(dots[2]); });
    expect(api.scrollTo).toHaveBeenCalledWith(2);
    expect(next.disabled).toBe(true);
    act(() => { fireEvent.click(prev); });
    expect(dots[1].getAttribute('aria-current')).toBe('true');
  });
  it('English texts; unsubscribes on unmount; nothing without services', async () => {
    const { unmount } = await mount('en');
    const api = fake.api as ReturnType<typeof makeApi>;
    expect(screen.getByRole('region', { name: 'Audit services' })).toBeTruthy();
    expect(screen.getAllByText('Learn more')).toHaveLength(4);
    expect(api.handlers.select).toHaveLength(1);
    unmount();
    expect(api.handlers.select).toHaveLength(0);
    const { container } = render(<ServiceCarousel locale="uk" services={[]} />);
    expect(container.innerHTML).toBe('');
  });
  it('plays by itself while on screen, stops off screen, while the mouse is on the block and while keyboard focus is in it', async () => {
    await mount();
    const api = fake.api as ReturnType<typeof makeApi>;
    expect(api.autoplay.play).not.toHaveBeenCalled(); // not on screen yet
    act(() => observe!(true));
    expect(api.playing).toBe(true);
    act(() => observe!(false));
    expect(api.playing).toBe(false);
    act(() => observe!(true));
    expect(api.playing).toBe(true);
    const region = screen.getByRole('region', { name: 'Аудиторські послуги' });
    // Hover anywhere on the block (the arrows too) holds it; a touch does not.
    act(() => { fireEvent.pointerOver(region, { pointerType: 'touch' }); });
    expect(api.playing).toBe(true);
    act(() => { fireEvent.pointerOver(region, { pointerType: 'mouse' }); });
    expect(api.playing).toBe(false);
    act(() => { fireEvent.pointerOut(region, { pointerType: 'mouse', relatedTarget: document.body }); });
    expect(api.playing).toBe(true);
    // Keyboard focus inside holds it until it leaves the block.
    const next = screen.getByRole('button', { name: 'Наступна послуга' });
    act(() => { next.focus(); });
    expect(api.playing).toBe(false);
    act(() => { next.blur(); });
    expect(api.playing).toBe(true);
    // No pause button any more (client 07.12.2026).
    expect(screen.queryByRole('button', { name: /автоперемикання/ })).toBeNull();
  });
  it('keeps playing after Embla re-initialises (resize), and the plugin cannot restart itself while held', async () => {
    await mount();
    const api = fake.api as ReturnType<typeof makeApi>;
    act(() => observe!(true));
    api.playing = false; // reInit re-creates the plugin stopped
    act(() => api.emit('reInit'));
    expect(api.playing).toBe(true);
    act(() => { fireEvent.pointerOver(screen.getByRole('region'), { pointerType: 'mouse' }); });
    api.playing = true; // e.g. its own restart after a drag
    await act(async () => { api.emit('autoplay:play'); await Promise.resolve(); });
    expect(api.playing).toBe(false);
  });
  it('reduced motion: no autoplay', async () => {
    reduce = true;
    await mount();
    act(() => observe!(true));
    expect((fake.api as ReturnType<typeof makeApi>).autoplay.play).not.toHaveBeenCalled();
  });
  it('slides without a slug (the industries) are not links and have no button; own region label, neutral arrow names', async () => {
    vi.useFakeTimers();
    render(<ServiceCarousel locale="uk" label="Галузі, в яких ми працюємо" services={[{ documentId: 'a', title: 'Видобування', photo: 'https://cms.test/m.jpg' }, { documentId: 'b', title: 'Сфера ІТ' }]} />);
    await act(async () => { vi.runAllTimers(); });
    vi.useRealTimers();
    expect(screen.getByRole('region', { name: 'Галузі, в яких ми працюємо' })).toBeTruthy();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.queryByText('Детальніше')).toBeNull();
    expect(document.querySelectorAll('.scar-static')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Наступний слайд' })).toBeTruthy();
    expect(screen.getByText('Видобування')).toBeTruthy();
  });
});
