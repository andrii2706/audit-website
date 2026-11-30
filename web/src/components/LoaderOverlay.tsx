import './page-loader.css';

/**
 * The loading look (design 30.11): daisyUI «ring» on a fixed full-screen overlay that covers the header and footer
 * and blurs them slightly. Used by PageLoader (route loading state) and NavProgress (navigation in progress).
 * Appears after ~0.15 s (CSS), so fast loads never flash it.
 */
export default function LoaderOverlay({ label, global = false }: { label: string; global?: boolean }) {
  return (
    <div role="status" aria-live="polite" className={global ? 'page-loader is-global' : 'page-loader'}>
      <span className="loading loading-ring loading-xl" aria-hidden="true" />
      <span className="page-loader-text">{label}</span>
    </div>
  );
}
