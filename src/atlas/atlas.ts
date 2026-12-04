import { MapSummary } from '../models/GameMap';
import { MapService } from '../services/MapService';
import { Area, atlasLink, drawChart, Geography } from './chart';
import { CONFIG } from '../configuration';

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

export function mountAtlas(root: HTMLElement, enterVillage: EnterVillage) {
  const heading = root.querySelector<HTMLHeadingElement>('h1')!;
  const crumb = root.querySelector('nav')!;
  const plate = root.querySelector<HTMLElement>('.atlas-plate')!;
  const index = root.querySelector<HTMLElement>('.atlas-index')!;
  let data: Geography;
  let current: AbortController;

  function render() {
    current?.abort();
    current = new AbortController();
    const { signal } = current;
    const [, continentId, regionId] = location.hash.split('/');
    const continent = data.continents.find(item => item.id === continentId);
    const region = continent?.regions.find(item => item.id === regionId);
    const active = region ?? continent;
    heading.textContent = active?.name ?? 'World atlas';
    document.title = heading.textContent + ' | Rise of Epochs';
    crumb.replaceChildren(link('World', atlasLink()));
    if (continent) crumb.append(link(continent.name, atlasLink(continent)));
    if (region) crumb.append(link(region.name, atlasLink(continent, region)));
    crumb.lastElementChild?.setAttribute('aria-current', 'page');

    const chart = drawChart(data, continent, region);
    plate.replaceChildren(chart.element);
    index.replaceChildren(element('h2', region ? 'Villages' : continent ? 'Historic regions' : 'Continents'));
    if (!region) {
      const list = element('ol', '', 'place-list');
      const choices: Area[] = continent?.regions ?? data.continents;
      choices.forEach((place, i) => {
        const row = element('li');
        const target = continent ? atlasLink(continent, place) : atlasLink(data.continents[i]);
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
      void loadVillages();
    }

    async function loadVillages() {
      const status = element('p', 'Locating villages…', 'atlas-status');
      status.setAttribute('role', 'status');
      index.append(status);
      try {
        const villages = await MapService.getAtlasMarkers(signal);
        if (signal.aborted) return;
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
            : 'assets/atlas/village.png';
          icon.alt = '';
          marker.append(icon, element('span', village.name, 'portal-nav'));
          marker.setAttribute('aria-label', 'Enter ' + village.name);
          if (position.x >= 0 && position.x <= 1000 && position.y >= 0 && position.y <= 520) plate.append(marker);
          const entry = button(village.name, launch, 'village-entry portal-action');
          index.append(entry, element('p', `${village.atlas_latitude.toFixed(2)}, ${village.atlas_longitude.toFixed(2)}`, 'village-location'));
        }
        if (found) status.remove();
        else status.textContent = 'No villages are available in this region.';
      } catch (error) {
        if (signal.aborted) return;
        status.textContent = error instanceof Error ? error.message : 'The village could not be loaded.';
        index.append(button('Try again', render, 'atlas-retry portal-action'));
      }
    }
  }

  function navigate() {
    if (!root.hidden && data) { render(); heading.focus({preventScroll:true}); }
  }

  async function load() {
    try {
      const response = await fetch('assets/atlas/geography.json');
      if (!response.ok) throw new Error('Atlas unavailable');
      data = await response.json() as Geography;
      render();
    } catch {
      index.replaceChildren(element('p', 'The atlas could not be loaded.', 'atlas-status'),
        button('Try again', () => { void load(); }, 'atlas-retry portal-action'));
    }
  }
  window.addEventListener('hashchange', navigate);
  void load();
  return () => { current?.abort(); window.removeEventListener('hashchange', navigate); };
}
