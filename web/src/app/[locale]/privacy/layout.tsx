import { notFound } from 'next/navigation';
import { isLocale } from '@/i18n/config';
import { hasPrivacyContent } from '@/lib/privacy';
import { getPrivacyPage } from '@/lib/strapi';

/**
 * 404 while the policy has no text in this language — checked BEFORE the page's loading.tsx starts streaming, so the
 * status is a real 404 (a streamed response can't change it any more).
 */
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale) || !hasPrivacyContent(await getPrivacyPage(locale))) notFound();
  return children;
}
