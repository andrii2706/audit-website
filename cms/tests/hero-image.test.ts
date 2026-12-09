import { describe, expect, it } from 'vitest';
import { heroImage } from '../src/seed/content-updates/hero-image';

describe('heroImage (2026-12-09-hero-image)', () => {
  const fake = (current: unknown, root = process.cwd()) => {
    const uploads: any[] = [];
    const updates: any[] = [];
    return {
      uploads,
      updates,
      strapi: {
        dirs: { app: { root } },
        contentType: () => ({ options: { draftAndPublish: false } }),
        documents: () => ({
          findFirst: async () => ({ documentId: 'h', heroImage: current }),
          update: async (a: any) => { updates.push(a); },
        }),
        plugin: () => ({ service: () => ({ upload: async (a: any) => { uploads.push(a); return [{ id: 11 }]; } }) }),
      },
    };
  };

  it('uploads the shipped photo and puts it on the home page in both languages when the field is empty', async () => {
    const f = fake(null);
    expect(await heroImage(f.strapi as any)).toEqual(['home page hero photo: hero-handshake.jpg']);
    expect(f.uploads[0].files.originalFilename).toBe('hero-handshake.jpg');
    expect(f.uploads[0].files.mimetype).toBe('image/jpeg');
    expect(f.updates.map((u) => [u.locale, u.data.heroImage])).toEqual([['uk', 11], ['en', 11]]);
  });

  it('keeps a photo an editor already chose', async () => {
    const f = fake({ id: 3, name: 'our-office.jpg' });
    expect(await heroImage(f.strapi as any)).toEqual(['home page already has a hero photo, kept']);
    expect(f.uploads).toEqual([]);
    expect(f.updates).toEqual([]);
  });

  it('does nothing without a home page', async () => {
    const f = fake(null);
    f.strapi.documents = () => ({ findFirst: async () => null, update: async () => {} }) as any;
    expect(await heroImage(f.strapi as any)).toEqual(['no home page yet']);
    expect(f.uploads).toEqual([]);
  });

  it('fails loudly (and is retried next start) when the file is missing', async () => {
    const f = fake(null, '/nowhere');
    await expect(heroImage(f.strapi as any)).rejects.toThrow('not found');
  });
});
