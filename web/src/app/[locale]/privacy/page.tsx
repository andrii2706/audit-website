import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHead, Prose } from '@/components/concept/parts';
import { isLocale } from '@/i18n/config';
import { getDictionary } from '@/i18n/get-dictionary';
import { trail } from '@/lib/breadcrumbs';
import { hasPrivacyContent, privacyLocales } from '@/lib/privacy';
import { buildMetadata } from '@/lib/seo';
import { getPrivacyPage } from '@/lib/strapi';

export const revalidate = 3600;
type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const [d, page, available] = await Promise.all([getDictionary(locale), getPrivacyPage(locale), privacyLocales()]);
  return buildMetadata({
    locale,
    path: '/privacy',
    title: page?.seo?.metaTitle || page?.title || d.footer.privacy,
    description: page?.seo?.metaDescription,
    locales: available,
  });
}

/** Privacy policy: the text from the CMS as it is (client / lawyer), with the site's editorial head. */
export default async function PrivacyPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, page] = await Promise.all([getDictionary(locale), getPrivacyPage(locale)]);
  if (!hasPrivacyContent(page)) notFound();
  return (
    <>
      <PageHead locale={locale} crumbs={trail(dict, 'privacy')} crumbsLabel={dict.nav.breadcrumbs} title={page.title || dict.footer.privacy} />
      <section className="section section-tight">
        <div className="wrap">
          <Prose content={page.content} />
        </div>
      </section>
    </>
  );
}
