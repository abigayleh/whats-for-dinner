import type { MetadataRoute } from 'next';
import { publicRoutes, siteUrl } from './lib/siteConfig';

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((route) => ({
    url: `${siteUrl}${route === '/' ? '' : route}`,
    changeFrequency: route === '/browse' ? 'daily' : 'monthly',
    priority: route === '/' ? 1 : 0.7,
  }));
}
