// Curated dummy barbershop imagery with deterministic per-service selection
// and offline-safe SVG data-URI fallback so PWA offline mode never shows broken images.

const BARBERSHOP_DUMMY_PHOTOS: Record<string, string[]> = {
  haircut: [
    'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=600&q=75',
    'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=600&q=75',
    'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=75',
    'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=600&q=75',
  ],
  care: [
    'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=75',
    'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=75',
    'https://images.unsplash.com/photo-1519699047748-de8e457a634e?auto=format&fit=crop&w=600&q=75',
  ],
  grooming: [
    'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=600&q=75',
    'https://images.unsplash.com/photo-1517832606299-7ae9b720a186?auto=format&fit=crop&w=600&q=75',
    'https://images.unsplash.com/photo-1593702288056-7927b442d0fa?auto=format&fit=crop&w=600&q=75',
  ],
};

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getServiceDummyImage(serviceId: string, category: string, name: string): string {
  const key = `${category} ${name}`.toLowerCase();
  let pool = BARBERSHOP_DUMMY_PHOTOS.haircut;

  if (key.includes('creambath') || key.includes('spa') || key.includes('wash') || key.includes('care') || key.includes('massage') || key.includes('treatment')) {
    pool = BARBERSHOP_DUMMY_PHOTOS.care;
  } else if (key.includes('beard') || key.includes('shave') || key.includes('groom') || key.includes('color') || key.includes('styling') || key.includes('pomade')) {
    pool = BARBERSHOP_DUMMY_PHOTOS.grooming;
  }

  const idx = hashString(serviceId || name) % pool.length;
  return pool[idx];
}

export function getServiceFallbackSvg(name: string, category: string): string {
  const initials = (name || 'FB')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const safeCat = (category || 'Barbershop').replace(/[<>&"]/g, '').slice(0, 18);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
    <rect width="400" height="300" fill="#18181B"/>
    <circle cx="200" cy="128" r="46" fill="#E6E2D3"/>
    <text x="200" y="142" text-anchor="middle" font-family="system-ui, sans-serif" font-size="34" font-weight="800" fill="#000000">${initials}</text>
    <text x="200" y="216" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#E6E2D3">${safeCat.toUpperCase()}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
