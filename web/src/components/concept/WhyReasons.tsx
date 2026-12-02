import { num } from './parts';
import './why-reasons.css';

type Reason = { id?: number | string; title: string; text?: string | null };

/**
 * «Чому обирають нас?» on the home page: heading, the intro text and its closing line on the left (static — it scrolls with the page).
 * The reasons: an accordion on desktop (design 29.11; native <details> — works without JavaScript and with the
 * keyboard, `name` makes it one-open-at-a-time) and a timeline with every text visible below 1024px (phone design
 * 29.11, variant E). Both are rendered; CSS shows one. A reason without text is a plain row / a title-only step.
 * The accordion keeps a fixed height (room for its longest text, 02.12), so the dark block doesn't jump when a row opens.
 */
export default function WhyReasons({ title, paras, lead, reasons }: { title?: string | null; paras: string[]; lead?: string | null; reasons: Reason[] }) {
  return (
    <div className="why-grid">
      <div className="why-side">
        <h2 id="why-title" className="display why-head">{title}</h2>
        {paras.map((p, i) => <p key={i} className="why-p">{p}</p>)}
        {lead && <p className="why-lead">{lead}</p>}
      </div>
      <ol className="why-tl">
        {reasons.map((r, i) => (
          <li key={r.id ?? i}>
            <span className="why-tl-dot" aria-hidden="true" />
            <div>
              <span className="mono why-n">{num(i)}</span>
              <h3 className="why-tl-t">{r.title}</h3>
              {r.text && <p>{r.text}</p>}
            </div>
          </li>
        ))}
      </ol>
      <div className="why-acc-wrap">
        <div className="why-acc">
          {reasons.map((r, i) =>
            r.text ? (
              <details key={r.id ?? i} name="why-reasons" open={i === 0}>
                <summary>
                  <span className="mono why-n">{num(i)}</span>
                  <span className="why-t">{r.title}</span>
                  <span className="plus" aria-hidden="true" />
                </summary>
                <p>{r.text}</p>
              </details>
            ) : (
              <div key={r.id ?? i} className="why-row">
                <span className="mono why-n">{num(i)}</span>
                <span className="why-t">{r.title}</span>
              </div>
            ),
          )}
        </div>
        {/* Invisible twin in the same grid cell: every row closed + the longest text. It sets the height, so opening
            any reason (even the last one) never changes the size of the block. */}
        <div className="why-acc why-acc-ghost" aria-hidden="true">
          {reasons.map((r, i) => (
            <div key={r.id ?? i} className="why-row why-ghost-row">
              <span className="mono why-n">{num(i)}</span>
              <span className="why-t">{r.title}</span>
            </div>
          ))}
          <div className="why-ghost-texts">
            {reasons.map((r, i) => (r.text ? <p key={r.id ?? i}>{r.text}</p> : null))}
          </div>
        </div>
      </div>
    </div>
  );
}
