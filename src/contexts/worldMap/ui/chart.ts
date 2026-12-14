export interface Area {
  id: string;
  name: string;
  label: [number, number];
  view: [number, number, number, number];
  path: string;
}
export interface Continent extends Area { regions: Area[] }
export interface Geography { continents: Continent[]; antarctica: Continent; rivers: string }

const ns = 'http://www.w3.org/2000/svg';
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}) {
  const node = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

export const worldMapLink = (continent?: Continent, region?: Area) =>
  ['#world-map', continent?.id, region?.id].filter(Boolean).join('/');

interface Position { x: number; y: number }
export interface Chart { element: SVGSVGElement; project: (longitude: number, latitude: number) => Position | undefined }

export function drawChart(data: Geography, unlocked: (id: string) => boolean, continent?: Continent, region?: Area): Chart {
  // Test membership against the same geographic outline the World Map draws.
  const outline = region && new Path2D(region.path);
  const context = outline && document.createElement('canvas').getContext('2d');
  const polar = continent?.id === 'antarctica';
  if (polar) {
    continent = data.antarctica;
    region = continent.regions.find(part => part.id === region?.id);
  }
  const area = region ?? continent;
  const [west, south, east, north] = area?.view ?? [-180, -89, 180, 84];
  const scale = Math.min(965 / Math.max(2, east - west), 490 / Math.max(2, north - south));
  const tx = 500 - (west + east) / 2 * scale;
  const ty = 260 + (south + north) / 2 * scale;
  const point = ([lon, lat]: number[]): Position => ({ x: tx + lon * scale, y: ty - lat * scale });

  const chart = svg('svg', { viewBox: '0 0 1000 520', class: 'chart', role: 'group',
    'aria-label': area ? area.name + ' map' : 'World map' });
  const defs = svg('defs');
  const width = polar ? 64 : 360;
  const height = polar ? 64 : 180;
  const relief = svg('pattern', { id: 'relief', patternUnits: 'userSpaceOnUse',
    x: -width / 2, y: -height / 2, width, height, viewBox: `0 0 ${width} ${height}` });
  relief.append(svg('image', { href: polar ? 'assets/world-map/polar.webp' : 'assets/world-map/relief.webp',
    width, height, preserveAspectRatio: 'none' }));
  const fog = svg('pattern', { id: 'mist', patternUnits: 'userSpaceOnUse', width: 30, height: 30 });
  fog.append(svg('image', { href: 'assets/world-map/mist.svg', width: 30, height: 30 }));
  defs.append(relief, fog);
  chart.append(defs);
  const geography = svg('g', { transform: `translate(${tx} ${ty}) scale(${scale})` });
  chart.append(geography);

  const step = area ? (region ? 5 : 10) : 30;
  let grid = '';
  for (let lon = -360; lon <= 540; lon += step) grid += `M${lon} -90v180`;
  for (let lat = -90; lat <= 90; lat += step) grid += `M-360 ${lat}h900`;
  if (polar) {
    for (let r = 5; r <= 70; r += 5) geography.append(svg('circle', { r, class: 'chart-grid' }));
    for (let angle = 0; angle < 360; angle += 30) {
      geography.append(svg('path', { d: 'M0 0V70', transform: `rotate(${angle})`, class: 'chart-grid' }));
    }
  } else geography.append(svg('path', { d: grid, class: 'chart-grid' }));

  function paint(shape: Area, parent: SVGGElement, style: string, href?: string) {
    const path = svg('path', { d: shape.path, class: style, 'fill-rule': 'evenodd' });
    if (!href) { parent.append(path); return; }
    const link = svg('a', { href, 'aria-label': shape.name, tabindex: -1 });
    const title = svg('title');
    title.textContent = shape.name;
    link.append(title, path);
    parent.append(link);
  }

  for (const shift of polar ? [0] : [-360, 0, 360]) {
    const layer = svg('g', { transform: `translate(${shift} 0)` });
    geography.append(layer);
    const fogLayer = svg('g');
    for (const land of polar ? [data.antarctica] : data.continents) {
      // The Pacific wraps across the edge of the printed world plate.
      if (land.view[2] + shift < -tx / scale - 30 || land.view[0] + shift > (1000 - tx) / scale + 30) continue;
      if (!unlocked(land.id)) {
        paint(land, fogLayer, 'fogged-land');
        continue;
      }
      paint(land, layer, continent && land !== continent ? 'land context' : 'land',
        !continent ? worldMapLink(land) : undefined);
      if (land === continent) {
        land.regions.forEach((part, i) => paint(part, layer,
          `district tint-${i % 5}${region === part ? ' selected' : ''}`,
          region ? undefined : worldMapLink(continent, part)));
      }
    }
    if (continent && !polar) layer.append(svg('path', { d: data.rivers, class: 'waterways' }));
    layer.append(fogLayer);
  }

  function caption(text: string, location: Position, style: string) {
    const label = svg('text', { x: location.x, y: location.y, class: style });
    label.textContent = text;
    return label;
  }

  if (!continent) {
    for (const [name, lon, lat] of [
      ['Pacific Ocean', -137, -10], ['Atlantic Ocean', -34, -26], ['Indian Ocean', 76, -32],
    ] as const) chart.append(caption(name, point([lon, lat]), 'sea-label'));
  }
  if (!region) {
    const places = continent?.regions ?? data.continents;
    places.forEach((item, index) => {
      const pos = point(item.label);
      if (!continent && !unlocked(item.id)) {
        chart.append(caption(item.name, pos, 'land-label fogged-label'));
        return;
      }
      const href = continent ? worldMapLink(continent, item) : worldMapLink(data.continents[index]);
      const link = svg('a', { href, tabindex: -1, 'aria-label': item.name });
      if (continent) {
        link.append(svg('circle', { cx: pos.x, cy: pos.y, r: 11, class: 'district-dot' }));
        link.append(caption(String(index + 1), {x: pos.x, y: pos.y + 4.5}, 'district-number'));
      } else {
        link.append(caption(item.name, pos, 'land-label'));
      }
      chart.append(link);
    });
  }
  function project(longitude: number, latitude: number): Position | undefined {
    if (!outline || !context) return;
    // Some Pacific island groups cross the date line in the World Map geometry.
    const lon = [longitude, longitude + 360, longitude - 360].find(x =>
      context.isPointInPath(outline, x, -latitude, 'evenodd'));
    if (lon === undefined) return;
    if (polar) {
      const angle = lon * Math.PI / 180;
      return point([(90 + latitude) * Math.sin(angle), (90 + latitude) * Math.cos(angle)]);
    }
    return point([lon, latitude]);
  }
  return { element: chart, project };
}
