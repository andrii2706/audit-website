'use client';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { JUMP_EVENT } from './events';

/**
 * GSAP + ScrollTrigger, bundled from npm (no third-party script; CSP stays `script-src 'self'`). Only ever loaded
 * through `useScrollScene` (scroll-scene.ts), as a separate chunk after the page has become interactive — it is the
 * heaviest library of the site and only the home page needs it.
 */
gsap.registerPlugin(ScrollTrigger);

// After a jump made by code (back to top), every scroll scene takes the state of the new position at once: without
// this, scrubbed scenes (the hero video, the lit-up words) would catch up visibly for a moment.
window.addEventListener(JUMP_EVENT, () => {
  ScrollTrigger.update();
  ScrollTrigger.getAll().forEach((st) => st.getTween()?.progress(1));
});

export { gsap, ScrollTrigger };
