/**
 * Shared Tailwind class recipes for the buttons of the mobile menu (MobileMenu). Every interactive recipe includes
 * `cursor-pointer`. The concept pages style their buttons in concept.css (`.btn`, `.btn-lime`…).
 */

// Buttons lift slightly with a soft shadow, press down on click, and nudge their trailing icon.
const btnBase =
  'group/btn inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-full border font-semibold transition-[background-color,border-color,translate,scale,color,box-shadow] duration-300 ease-(--ease-out-expo) hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-14px_rgba(11,18,32,0.45)] active:translate-y-0 active:scale-[0.98] active:shadow-none active:duration-100 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-none [&>svg:last-child]:transition-[translate] [&>svg:last-child]:duration-300 [&>svg:last-child]:ease-(--ease-out-expo) hover:[&>svg:last-child]:translate-x-0.5';

export const btn = {
  dark: `${btnBase} h-13 px-6 text-base border-transparent bg-ink text-white hover:bg-ink-2 sm:h-14 sm:px-7`,
  accent: `${btnBase} h-13 px-6 text-base border-transparent bg-accent text-white hover:bg-accent-hover sm:h-14 sm:px-7`,
  light: `${btnBase} h-13 px-6 text-base bg-card border-line text-ink hover:border-ink sm:h-14`,
  outline: `${btnBase} h-12 px-5 text-[15px] border-ink text-ink hover:bg-ink hover:text-white`,
  white: `${btnBase} h-13 px-6 text-base border-transparent bg-white text-ink hover:bg-bg`,
  accentSm: `${btnBase} h-11 px-5 text-[15px] border-transparent bg-accent text-white hover:bg-accent-hover`,
};

export const iconBtn =
  'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-transparent text-ink transition-[border-color,background-color,scale] duration-300 ease-(--ease-out-expo) hover:border-ink hover:bg-bg active:scale-95 active:duration-100';
