'use client';

import Link from 'next/link';
import type { Dictionary } from '@/i18n/get-dictionary';
import { cx } from '@/lib/format';
import { usePrivacyHref } from './PrivacyLink';

type Texts = Pick<Dictionary['form'], 'consent' | 'consentLinked' | 'consentLink'>;

/**
 * «Натискаючи, ви погоджуєтесь з обробкою персональних даних» under every lead form. Its last words link to the privacy
 * policy once the CMS has its text (PrivacyHrefProvider); until then the line is plain text, as before.
 */
export default function ConsentNote({ dict, className }: { dict: Texts; className?: string }) {
  const href = usePrivacyHref();
  if (!href || !dict.consentLinked?.includes('{link}')) return <p className={cx('form-note', className)}>{dict.consent}</p>;
  const [before, after] = dict.consentLinked.split('{link}');
  return (
    <p className={cx('form-note', className)}>
      {before}
      <Link className="cursor-pointer" href={href}>{dict.consentLink}</Link>
      {after}
    </p>
  );
}
