import type Phaser from 'phaser';
import { getJson, send } from '../net/http';
import type { BuildingUpgrade, GetPlayerBuildingsResponse, PlayerBuilding, ResearchTree } from '../net/protocol';
import { detail, menuButton, MenuView } from './menus/MenuView';
import { PopulationService } from './PopulationService';
import { refreshVillageStock } from './ResearchService';
import { formatDuration } from './duration';

const deadlines = new WeakMap<BuildingUpgrade, number>();

function secondsLeft(job: BuildingUpgrade): number {
    let end = deadlines.get(job);
    if (end === undefined) {
        end = Date.now() + job.finishes_at - job.server_time;
        deadlines.set(job, end);
    }
    return Math.max(0, Math.ceil((end - Date.now()) / 1000));
}

function buildings(scene: Phaser.Scene): PlayerBuilding[] {
    return scene.registry.get('playerBuildings') || [];
}

// The server finishes upgrades even while the player is away. Only poll when an
// observed deadline has passed, and reconcile just those buildings with the server.
export function watchBuildingUpgrades(scene: Phaser.Scene, mapId: number): void {
    for (const owned of buildings(scene)) {
        if (owned.upgrade) secondsLeft(owned.upgrade);
    }
    let fetching = false;
    const tick = async () => {
        if (fetching) return;
        const due = buildings(scene).filter(b => b.upgrade && secondsLeft(b.upgrade) === 0);
        if (!due.length) return;
        fetching = true;
        try {
            const response = await getJson<GetPlayerBuildingsResponse>(`/game/get_player_buildings/${mapId}`);
            const completed = response.player_buildings.filter(b =>
                due.some(old => old.id === b.id && old.upgrade && b.level >= old.upgrade.level));
            if (!completed.length || !scene.sys.isActive()) return;
            await Promise.all([refreshVillageStock(scene), PopulationService.refresh(scene, mapId)]);
            const changed: PlayerBuilding[] = [];
            scene.registry.set('playerBuildings', buildings(scene).map(owned => {
                const update = completed.find(b => b.id === owned.id);
                if (!update || !owned.upgrade || owned.upgrade.level > update.level) return owned;
                const current = {...owned, level: update.level, upgrade: update.upgrade};
                changed.push(current);
                return current;
            }));
            for (const building of changed) scene.events.emit('buildingUpgraded', building);
        } catch (error) {
            console.error('Could not refresh completed building upgrades.', error);
        } finally {
            fetching = false;
        }
    };
    scene.time.addEvent({delay: 1000, loop: true, callback: () => void tick()});
}

export function showUpgradeProgress(scene: Phaser.Scene, view: MenuView, owned: PlayerBuilding, reopen: () => void): void {
    const job = owned.upgrade;
    if (!job) return;
    const finished = (building: PlayerBuilding) => {
        if (building.id === owned.id) reopen();
    };
    const body = view.open(owned.building.name, () => {
        timer.remove(false);
        scene.events.off('buildingUpgraded', finished);
    });
    detail(body, `Upgrading to level ${job.level}`);
    const countdown = detail(body, '', 'choice-detail');
    const update = () => {
        countdown.textContent = `Time left: ${formatDuration(secondsLeft(job))}`;
    };
    update();
    const timer = scene.time.addEvent({delay: 500, loop: true, callback: update});
    scene.events.on('buildingUpgraded', finished);
}

export function addUpgradeAction(scene: Phaser.Scene, body: HTMLElement, owned: PlayerBuilding, tree: ResearchTree, reopen: () => void): void {
    const next = tree.levels.find(l => l.building_id === owned.building.id && l.level === owned.level + 1);
    if (!next || owned.upgrade || !next.costs?.length || !next.duration_seconds) return;
    const button = menuButton(`Upgrade to level ${next.level}`, async () => {
        button.disabled = true;
        try {
            const response = await send('POST', `/game/upgrade_building/${owned.id}/${next.id}`);
            const job: BuildingUpgrade = await response.json();
            secondsLeft(job);
            scene.registry.set('playerBuildings', buildings(scene).map(b => b.id === owned.id ? {...b, upgrade: job} : b));
            if (body.isConnected) reopen();
            await refreshVillageStock(scene);
            const map = scene.registry.get('map');
            if (map) await PopulationService.refresh(scene, map.id);
        } catch (error) {
            if (body.isConnected) {
                detail(body, error instanceof Error ? error.message : 'Upgrade failed.', 'shortage');
                button.disabled = false;
            }
        }
    });
    button.disabled = !!owned.building_current_production || next.costs.some(c => (tree.stock[c.item_id] || 0) < c.quantity);
    detail(button, `Upgrade time: ${formatDuration(next.duration_seconds)}`, 'choice-detail');
    for (const cost of next.costs) {
        const available = tree.stock[cost.item_id] || 0;
        detail(button, `${cost.item_name}: ${cost.quantity} · Available: ${available}`,
            available < cost.quantity ? 'shortage' : 'choice-detail');
    }
    if (owned.building_current_production) detail(button, 'Collect the production batch before upgrading.', 'choice-detail');
    body.append(button);
}
