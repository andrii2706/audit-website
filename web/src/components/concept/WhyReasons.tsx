import { num } from './parts';
import './why-reasons.css';

type Reason = { id?: number | string; title: string; text?: string | null };

/**
 * «Чому обирають нас?» on the home page: heading, the intro text and its closing line on the left (sticky on desktop).
 * The reasons: an accordion on desktop (design 29.11; native <details> — works without JavaScript and with the
 * keyboard, `name` makes it one-open-at-a-time) and a timeline with every text visible below 1024px (phone design
 * 29.11, variant E). Both are rendered; CSS shows one. A reason without text is a plain row / a title-only step.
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
    </div>
  );
}
