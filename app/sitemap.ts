import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: 'https://backtrack.websec.tools/' }, { url: 'https://backtrack.websec.tools/getting-started' }];
}
