import { Geography } from './chart';

// Includes images referenced by the map SVG and by CSS backgrounds.
const artwork = [
  'world-map/mist.svg', 'world-map/crown.png', 'world-map/polar.webp', 'world-map/relief.webp', 'world-map/valley.jpg',
  'world-map/village.png', 'world-map/wordmark.png', 'portal/menu-frame.svg',
  'portal/rise-login-button.png', 'portal/rise-login-jewel.png', 'portal/rise-login-trim.svg',
];

export async function loadWorldMap(progress: HTMLProgressElement, signal: AbortSignal): Promise<Geography> {
  // Geography, artwork, and the initial map render each advance the bar.
  progress.max = artwork.length + 2;
  progress.value = 0;
  const advance = () => { if (!signal.aborted) progress.value += 1; };

  async function loadGeography(): Promise<Geography> {
    const response = await fetch('assets/world-map/geography.json', { signal });
    if (!response.ok) throw new Error('World Map geography unavailable');
    const data: Geography = await response.json();
    advance();
    return data;
  }

  const images = artwork.map(async path => {
    const image = new Image();
    image.src = 'assets/' + path;
    await image.decode();
    advance();
  });
  const [data] = await Promise.all([loadGeography(), Promise.all(images)]);
  return data;
}
