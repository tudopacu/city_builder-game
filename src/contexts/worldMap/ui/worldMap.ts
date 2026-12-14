import { MapSummary } from '../../../models/GameMap';
import { WorldMapService } from '../api/WorldMapService';
import type { ContinentAccess } from '../../../net/protocol';
import { Area, worldMapLink, drawChart, Geography } from './chart';
import { loadWorldMap } from './loadWorldMap';
import { CONFIG } from '../../../configuration';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function link(text: string, href: string, className = '') {
  const node = element('a', text, className || 'portal-nav');
  node.href = href;
  return node;
}

function button(text: string, action: () => void, className = '') {
  const node = element('button', text, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

type EnterVillage = (map: MapSummary, signal: AbortSignal) => Promise<void>;

export function mountWorldMap(root: HTMLElement, enterVillage: EnterVillage) {
  const heading = root.querySelector<HTMLHeadingElement>('h1')!;
  const crumb = root.querySelector('nav')!;
  const plate = root.querySelector<HTMLElement>('.world-map-plate')!;
  const index = root.querySelector<HTMLElement>('.world-map-index')!;
  const loading = document.querySelector<HTMLElement>('#map-loading')!;
  const progress = loading.querySelector('progress')!;
  const retry = loading.querySelector('button')!;
  const startup = new AbortController();
  let data: Geography;
  let current: AbortController;
  let access: Map<string, ContinentAccess>;
  function unlocked(id: string) {
    return id === 'africa' || access.get(id)?.unlocked === true;
  }

  async function render() {
    current?.abort();
    current = new AbortController();
    const { signal } = current;
    const [, continentId, regionId] = location.hash.split('/');
    const continent = data.continents.find(item => item.id === continentId && unlocked(item.id));
    if (continentId && !continent) history.replaceState(null, '', worldMapLink());
    const region = continent?.regions.find(item => item.id === regionId);
    const active = region ?? continent;
    heading.textContent = active?.name ?? 'World Map';
    document.title = heading.textContent + ' | Rise of Epochs';
    crumb.replaceChildren(link('World', worldMapLink()));
    if (continent) crumb.append(link(continent.name, worldMapLink(continent)));
    if (region) crumb.append(link(region.name, worldMapLink(continent, region)));
    crumb.lastElementChild?.setAttribute('aria-current', 'page');

    const chart = drawChart(data, unlocked, continent, region);
    plate.replaceChildren(chart.element);
    index.replaceChildren(element('h2', region ? 'Villages' : continent ? 'Historic regions' : 'Continents'));
    if (!region) {
      const list = element('ol', '', 'place-list');
      const choices: Area[] = continent?.regions ?? data.continents;
      choices.forEach((place, i) => {
        const row = element('li');
        if (!continent && !unlocked(place.id)) {
          const locked = element('div', place.name, 'fogged-entry');
          const age = access.get(place.id)?.required_age;
          locked.append(element('small', age ? 'Unlocks at ' + age : 'Locked'));
          row.append(locked);
          list.append(row);
          return;
        }
        const target = continent ? worldMapLink(continent, place) : worldMapLink(data.continents[i]);
        const anchor = link('', target);
        const numeral = element('span', String(i + 1).padStart(2, '0'), 'place-number');
        numeral.setAttribute('aria-hidden', 'true');
        if (continent) anchor.append(numeral);
        anchor.append(element('span', place.name));
        row.append(anchor);
        list.append(row);
      });
      index.append(list);
    } else {
      await loadVillages();
    }

    async function loadVillages() {
      const status = element('p', 'Locating villages…', 'world-map-status');
      status.setAttribute('role', 'status');
      index.append(status);
      try {
        const villages = await WorldMapService.getVillageMarkers(signal);
        if (signal.aborted) return;
        const icons: Promise<void>[] = [];
        let found = false;
        let opening = false;
        for (const village of villages) {
          const position = chart.project(village.atlas_longitude, village.atlas_latitude);
          if (!position) continue;
          found = true;
          const launch = async () => {
            if (opening) return;
            opening = true;
            marker.disabled = entry.disabled = true;
            status.textContent = 'Opening village…';
            index.append(status);
            try { await enterVillage(village, signal); }
            catch (error) {
              if (signal.aborted) return;
              status.textContent = error instanceof Error ? error.message : 'The village could not be opened.';
              opening = false;
              marker.disabled = entry.disabled = false;
            }
          };
          const marker = button('', launch, 'village-marker');
          marker.style.left = (position.x / 10) + '%';
          marker.style.top = (position.y / 5.2) + '%';
          const icon = element('img');
          icon.src = village.icon_url
            ? (CONFIG.cdnUrl ?? '') + village.icon_url
            : 'assets/world-map/village.png';
          icon.alt = '';
          if (root.hidden && village.icon_url) {
            icons.push(icon.decode().catch(() => { icon.src = 'assets/world-map/village.png'; }));
          }
          marker.append(icon, element('span', village.name, 'portal-nav'));
          marker.setAttribute('aria-label', 'Enter ' + village.name);
          if (position.x >= 0 && position.x <= 1000 && position.y >= 0 && position.y <= 520) plate.append(marker);
          const entry = button(village.name, launch, 'village-entry portal-action');
          index.append(entry, element('p', `${village.atlas_latitude.toFixed(2)}, ${village.atlas_longitude.toFixed(2)}`, 'village-location'));
        }
        await Promise.all(icons);
        if (signal.aborted) return;
        if (found) status.remove();
        else status.textContent = 'No villages are available in this region.';
      } catch (error) {
        if (signal.aborted) return;
        status.textContent = error instanceof Error ? error.message : 'The village could not be loaded.';
        index.append(button('Try again', render, 'world-map-retry portal-action'));
      }
    }
  }

  function navigate() {
    if (!root.hidden && data) { render(); heading.focus({preventScroll:true}); }
  }

  async function load() {
    try {
      [data, access] = await Promise.all([
        loadWorldMap(progress, startup.signal),
        WorldMapService.getContinentAccess(startup.signal),
      ]);
      // A bookmark or a hash change during startup can select a region.
      let renderedHash: string;
      do {
        if (startup.signal.aborted) return;
        renderedHash = location.hash;
        await render();
      } while (renderedHash !== location.hash);
      if (startup.signal.aborted) return;
      progress.value = progress.max;
      loading.hidden = true;
      root.hidden = false;
      heading.focus({preventScroll: true});
    } catch {
      if (startup.signal.aborted) return;
      startup.abort();
      progress.hidden = true;
      loading.querySelector('[role="status"]')!.textContent = 'The World Map could not be loaded.';
      retry.hidden = false;
      retry.onclick = () => location.reload();
    }
  }
  window.addEventListener('hashchange', navigate);
  void load();
  return () => {
    startup.abort();
    current?.abort();
    loading.hidden = true;
    window.removeEventListener('hashchange', navigate);
  };
}
