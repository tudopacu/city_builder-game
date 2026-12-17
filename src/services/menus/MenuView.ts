import { CONFIG } from '../../configuration';
import type { Item } from '../../net/protocol';

export function menuButton(label: string, action: () => void, primary = false): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = primary ? 'portal-action' : 'portal-nav';
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
}

export function detail(parent: HTMLElement, value: string, className = ''): HTMLElement {
    const line = document.createElement('span');
    line.className = className;
    line.textContent = value;
    parent.append(line);
    return line;
}

export function itemDetail(parent: HTMLElement, item: Item | undefined, label: string): void {
    const line = detail(parent, label);
    if (!item?.image_url) return;

    const image = document.createElement('img');
    image.className = 'village-item-image';
    image.alt = '';
    image.src = (CONFIG.cdnUrl ?? '') + item.image_url;
    image.addEventListener('error', () => image.remove(), {once: true});
    line.prepend(image);
}

export class MenuView {
    readonly root = document.createElement('div');
    private panel?: HTMLElement;
    private onClose?: () => void;
    private opener?: HTMLElement;

    constructor(host: HTMLElement) {
        this.root.className = 'village-ui';
        host.append(this.root);
    }

    open(title: string, onClose?: () => void): HTMLElement {
        this.close();
        this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
        this.onClose = onClose;
        const panel = document.createElement('section');
        panel.className = 'village-panel';
        panel.setAttribute('aria-label', title);
        const header = document.createElement('header');
        const heading = document.createElement('h2');
        heading.textContent = title;
        const close = menuButton('Close', () => this.close());
        header.append(heading, close);
        const body = document.createElement('div');
        body.className = 'village-panel-body';
        panel.append(header, body);
        panel.addEventListener('keydown', event => {
            if (event.key === 'Escape') this.close();
        });
        this.root.append(panel);
        this.panel = panel;
        close.focus({preventScroll: true});
        return body;
    }

    close(): void {
        if (!this.panel) return;
        this.panel.remove();
        this.panel = undefined;
        this.onClose?.();
        this.onClose = undefined;
        this.opener?.focus({preventScroll: true});
    }
}
