/**
 * Вкладка «Мои филиалы» (v1.33) в хабе «Рейтинги и достижения».
 *
 * Карта города 2.5D: запечённые слои (art/city.ts) с параллаксом, здания районов
 * со скинами/замками, плавный зум-фокус на выбранный район, ambient-анимации
 * (огоньки на воде, фонтан, машины) с авто-отключением на слабых устройствах.
 * Справа — компактная карточка управления: уровень точки, персонал (наём/обучение),
 * скин и VIP-заказ сети («Провести самому» / «Делегировать»).
 */
import Phaser from 'phaser';
import { addCard } from './infoModals';
import { addText, COLORS, showToast, UIButton } from './widgets';
import { audio } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import { ACHIEVEMENT_BY_ID, tierName } from '../data/achievements';
import { salonRatePerHour } from '../data/economy';
import { MAX_LEVEL } from '../data/upgrades';
import {
  BOOM_MULT,
  BRANCHES_UNLOCK_LEVEL,
  DISTRICTS,
  DISTRICT_BY_ID,
  OPENABLE_DISTRICTS,
  branchCount,
  branchHireCost,
  branchLevelCost,
  branchOwned,
  branchRate,
  branchSkinCost,
  branchTrainCost,
  isBoom,
  type BranchSkinId,
  type BranchState,
  type DistrictDef,
  type DistrictId,
} from '../data/branches';
import { MAP_H, MAP_W, ROAD, FOUNTAIN, bakeCityLayers, destroyCityLayers, drawDistrictBuilding, selectedRingColor, skinColor } from '../art/city';
import { i18n } from '../i18n';

/** Левый верхний угол области карты в координатах контента хаба. */
const MAP_X = -556;
const MAP_Y = -172;
/** Центр карты в координатах контента (mapRoot стоит здесь). */
const MAP_CX = MAP_X + MAP_W / 2;
const MAP_CY = MAP_Y + MAP_H / 2;
/** Правая колонка: карточка района и карточка VIP-заказа. */
const CARD_X = 156;
const CARD_Y = -176;
const CARD_W = 404;
const CARD_H = 420;
const VIP_Y = 252;
const VIP_H = 84;

export interface BranchesViewOpts {
  /** Полная перерисовка вкладки (для тизера/после смены уровня). */
  rebuild: () => void;
  onCoins?: () => void;
  /** Перейти в салон (VIP-заказ «Провести самому»): хаб закрывается, игра стартует. */
  onStartVip: () => void;
}

interface DistrictView {
  holder: Phaser.GameObjects.Container;
  ring: Phaser.GameObjects.Graphics;
  body: Phaser.GameObjects.Graphics;
  badgeG: Phaser.GameObjects.Graphics;
  badgeT: Phaser.GameObjects.Text;
  nameT: Phaser.GameObjects.Text;
}

export class BranchesView {
  /** Выбранный на карте район (null — обзор всего города). */
  selected: DistrictId | null = null;

  private content: Phaser.GameObjects.Container | null = null;
  private mapRoot: Phaser.GameObjects.Container | null = null;
  private farImg: Phaser.GameObjects.Image | null = null;
  private nearImg: Phaser.GameObjects.Image | null = null;
  private districtLayer: Phaser.GameObjects.Container | null = null;
  private cardC: Phaser.GameObjects.Container | null = null;
  private summaryT: Phaser.GameObjects.Text | null = null;
  private overviewBtn: UIButton | null = null;
  private views: Partial<Record<DistrictId, DistrictView>> = {};
  private maskGfx: Phaser.GameObjects.Graphics | null = null;
  private mask: Phaser.Display.Masks.GeometryMask | null = null;
  private moveHandler: ((p: Phaser.Input.Pointer) => void) | null = null;
  private tweens: Phaser.Tweens.Tween[] = [];
  private ambientTweens: Phaser.Tweens.Tween[] = [];
  private ambient: Phaser.GameObjects.GameObject[] = [];
  private adaptiveTimer: Phaser.Time.TimerEvent | null = null;
  private zoomed = false;
  /** Карта сейчас собрана в контейнере хаба (для счётчика открытых карт в registry). */
  private attached = false;

  constructor(
    readonly scene: Phaser.Scene,
    readonly store: GameStore,
    readonly opts: BranchesViewOpts,
  ) {}

  /* ======================================================================
   *  Сборка и очистка
   * ==================================================================== */

  /** Полная сборка вкладки в контейнер хаба. */
  build(c: Phaser.GameObjects.Container): void {
    this.detach();
    this.content = c;
    const d = this.store.data;
    if (d.level < BRANCHES_UNLOCK_LEVEL) {
      this.buildTeaser(c);
      return;
    }
    const sc = this.scene;
    sc.registry.set('gsCityViews', (((sc.registry.get('gsCityViews') as number | undefined) ?? 0) + 1));
    this.attached = true;
    const layers = bakeCityLayers(sc);
    addCard(c, sc, MAP_X - 4, MAP_Y - 4, MAP_W + 8, MAP_H + 8, { fill: 0xfff3e6, fillAlpha: 0.92, border: 0xf0d5c6, radius: 22 });
    const root = sc.add.container(MAP_CX, MAP_CY);
    c.add(root);
    this.mapRoot = root;
    // слои города (чуть крупнее кадра, чтобы параллакс не открывал пустые края)
    this.farImg = sc.add.image(0, 0, layers.far).setDisplaySize(MAP_W + 28, MAP_H + 20);
    this.nearImg = sc.add.image(0, 0, layers.near).setDisplaySize(MAP_W + 28, MAP_H + 20);
    root.add(this.farImg);
    root.add(this.nearImg);
    // маска по области карты (мир): контент модалки живёт в (640, 360)
    const mg = sc.make.graphics({ x: 0, y: 0 }, false);
    mg.fillStyle(0xffffff, 1);
    mg.fillRect(640 + MAP_X, 360 + MAP_Y, MAP_W, MAP_H);
    this.maskGfx = mg;
    this.mask = mg.createGeometryMask();
    root.setMask(this.mask);

    // районы
    const layer = sc.add.container(0, 0);
    root.add(layer);
    this.districtLayer = layer;
    for (const def of DISTRICTS) this.createDistrictView(layer, def);

    // при открытии — обзор всего города (без зума); район выбирается тапом по карте
    if (this.selected && !DISTRICT_BY_ID[this.selected]) this.selected = null;

    // сводка сети (поверх карты, не зумится)
    addCard(c, sc, MAP_X + 10, MAP_Y + 10, 440, 44, { fill: 0xffffff, fillAlpha: 0.88, radius: 16, border: 0xf0d5c6 });
    this.summaryT = addText(sc, MAP_X + 24, MAP_Y + 32, '', 13, COLORS.brown).setOrigin(0, 0.5);
    c.add(this.summaryT);
    this.overviewBtn = new UIButton(sc, {
      x: MAP_X + MAP_W - 64,
      y: MAP_Y + 32,
      w: 104,
      h: 36,
      label: i18n('Обзор'),
      color: 'cream',
      fontSize: 15,
      radius: 18,
      onClick: () => this.selectDistrict('__overview__' as DistrictId),
    });
    c.add(this.overviewBtn);

    // карточка района + VIP-заказ
    this.cardC = sc.add.container(0, 0);
    c.add(this.cardC);

    this.buildAmbient(root);
    this.updateAllViews();
    this.renderCard();
    this.updateSummary();
    this.applyZoom(false);
    this.attachInput();
  }

  /** Снять обработчики и пружинки перед перерисовкой хаба (текстуры города остаются). */
  detach(): void {
    if (this.attached) {
      this.attached = false;
      const n = Math.max(0, ((this.scene.registry.get('gsCityViews') as number | undefined) ?? 1) - 1);
      this.scene.registry.set('gsCityViews', n);
    }
    for (const t of this.tweens) t.remove();
    this.tweens = [];
    this.stopAmbient();
    if (this.moveHandler) {
      this.scene.input.off('pointermove', this.moveHandler);
      this.moveHandler = null;
    }
    if (this.adaptiveTimer) {
      this.adaptiveTimer.remove(false);
      this.adaptiveTimer = null;
    }
    if (this.mask) {
      this.mapRoot?.clearMask();
    }
    this.maskGfx?.destroy();
    this.maskGfx = null;
    this.mask = null;
    this.content = null;
    this.mapRoot = null;
    this.farImg = null;
    this.nearImg = null;
    this.districtLayer = null;
    this.cardC = null;
    this.summaryT = null;
    this.overviewBtn = null;
    this.views = {};
    this.zoomed = false;
  }

  /** Полное освобождение (хаб закрыт): снимаем всё и удаляем запечённые текстуры карты. */
  dispose(): void {
    this.detach();
    const sc = this.scene;
    // панель хаба ещё 140 мс доигрывает анимацию закрытия — текстуры удаляем после неё,
    // и только если карта не открыта заново (иначе новые картинки остались бы без текстур)
    sc.time.delayedCall(320, () => {
      if (((sc.registry.get('gsCityViews') as number | undefined) ?? 0) <= 0) destroyCityLayers(sc);
    });
  }

  /* ======================================================================
   *  Тизер для 7–8 уровней
   * ==================================================================== */

  private buildTeaser(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    const d = this.store.data;
    const w = 860;
    const h = 390;
    addCard(c, sc, -w / 2, -110, w, h, { fill: 0xffffff, fillAlpha: 0.94, radius: 24, border: 0xf0d5c6 });
    const g = sc.add.graphics();
    g.fillStyle(0xfff0c2, 1);
    g.fillCircle(0, -56, 40);
    g.lineStyle(3, 0xf0a52a, 1);
    g.strokeCircle(0, -56, 40);
    c.add(g);
    c.add(sc.add.image(0, -56, 'icon_lock').setDisplaySize(44, 44));
    c.add(addText(sc, 0, 12, i18n('Мои филиалы'), 30, COLORS.pinkDeep).setOrigin(0.5));
    c.add(addText(sc, 0, 48, i18n('Сеть салонов откроется на {0} уровне', [BRANCHES_UNLOCK_LEVEL]), 19, COLORS.brown).setOrigin(0.5));
    c.add(
      addText(
        sc,
        0,
        104,
        i18n('Ваш салон станет сердцем сети в «Солнечном квартале». В «Тихом дворике» появится первый филиал, а дальше — Парковая аллея, Деловой проспект и Золотая набережная: уровень точки, мастера, скины и пассивный доход вместе с салоном.'),
        14,
        COLORS.brownSoft,
        { fontStyle: 'normal', align: 'center', wordWrap: { width: w - 120 }, lineSpacing: 3 },
      ).setOrigin(0.5),
    );
    const left = Math.max(0, BRANCHES_UNLOCK_LEVEL - d.level);
    c.add(addText(sc, 0, 178, i18n('Сейчас уровень {0} из {1} · осталось {2}', [d.level, MAX_LEVEL, left]), 15.5, '#7E68C8', { fontStyle: 'bold' }).setOrigin(0.5));
    c.add(addText(sc, 0, 212, i18n('Доход салона сейчас: +{0} монет/ч — от него считаются цены и доходы районов', [this.store.passiveRatePerHour()]), 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
    c.add(addText(sc, 0, 250, i18n('Фонд развития сети из «Развития сети» пойдёт в оплату первого филиала'), 13, '#3E9F7C', { fontStyle: 'normal' }).setOrigin(0.5));
  }

  /* ======================================================================
   *  Карта: районы, параллакс, ambient, фокус
   * ==================================================================== */

  private createDistrictView(layer: Phaser.GameObjects.Container, def: DistrictDef): void {
    const sc = this.scene;
    // контейнер стоит так, чтобы основание здания было в точке района (map.x, map.y)
    const holder = sc.add.container(def.map.x - MAP_W / 2, def.map.y - 36 - MAP_H / 2);
    const ring = sc.add.graphics();
    const body = sc.add.graphics();
    const badgeG = sc.add.graphics();
    const badgeT = addText(sc, 34, -2, '', 13, '#7A4E16').setOrigin(0.5);
    const nameT = addText(sc, 0, 30, def.title, 12.5, COLORS.brown, { stroke: '#FFF9F2', strokeThickness: 5 }).setOrigin(0.5);
    holder.add(ring);
    holder.add(body);
    holder.add(badgeG);
    holder.add(badgeT);
    holder.add(nameT);
    holder.setSize(140, 124);
    holder.setInteractive(new Phaser.Geom.Rectangle(0, 0, 140, 124), Phaser.Geom.Rectangle.Contains);
    holder.input!.cursor = 'pointer';
    holder.on('pointerup', () => this.selectDistrict(def.id));
    layer.add(holder);
    this.views[def.id] = { holder, ring, body, badgeG, badgeT, nameT };
  }

  private updateDistrictView(id: DistrictId): void {
    const v = this.views[id];
    if (!v) return;
    const def = DISTRICT_BY_ID[id];
    const d = this.store.data;
    const owned = id === 'sunny' ? true : !!branchOwned(d, id);
    const st: BranchState | null =
      id === 'sunny' ? { level: Math.min(MAX_LEVEL, Math.max(1, d.level)), staff: [], skin: 'standard' } : (d.branches?.owned?.[id] ?? null);
    drawDistrictBuilding(v.body, def, { owned, state: st, boom: isBoom(d, id) });
    // кольцо выбора
    v.ring.clear();
    if (this.selected === id) {
      const col = selectedRingColor(def);
      v.ring.fillStyle(col, 0.16);
      v.ring.fillEllipse(0, 8, 142, 48);
      v.ring.lineStyle(4, col, 0.95);
      v.ring.strokeEllipse(0, 8, 142, 48);
    }
    // бейдж уровня
    v.badgeG.clear();
    v.badgeT.setText('');
    if (owned && st) {
      v.badgeG.fillStyle(0xfff6e2, 1);
      v.badgeG.fillCircle(34, -2, 14);
      v.badgeG.lineStyle(2.5, 0xf0a52a, 1);
      v.badgeG.strokeCircle(34, -2, 14);
      v.badgeT.setText(String(st.level));
    }
    v.nameT.setAlpha(owned ? 1 : 0.78);
  }

  private updateAllViews(): void {
    for (const def of DISTRICTS) this.updateDistrictView(def.id);
  }

  private updateSummary(): void {
    if (!this.summaryT) return;
    const d = this.store.data;
    this.summaryT.setText(
      i18n('Сеть: филиалов {0} из {1} · уровень {2} · доход всех точек +{3}/ч', [branchCount(d), OPENABLE_DISTRICTS.length, this.store.networkLevel(), this.store.passiveRatePerHour()]),
    );
  }

  /** Лёгкие ambient-анимации: блики на воде, фонтан, машинки на улице. */
  private buildAmbient(root: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    const addTw = (tw: Phaser.Tweens.Tween): void => {
      this.ambientTweens.push(tw);
    };
    // блики на реке
    const shimmers: Array<[number, number, number]> = [
      [668, 84, 0.35],
      [654, 176, 0.3],
      [672, 196, 0.3],
    ];
    shimmers.forEach(([lx, ly, a], i) => {
      const e = sc.add.ellipse(lx - MAP_W / 2, ly - MAP_H / 2, 26, 5, 0xffffff, a);
      e.setAlpha(0.12);
      root.add(e);
      this.ambient.push(e);
      addTw(sc.tweens.add({ targets: e, alpha: a, duration: 1400 + i * 380, yoyo: true, repeat: -1, delay: i * 420, ease: 'Sine.easeInOut' }));
    });
    // фонтан в «Парковой аллее»
    for (let i = 0; i < 3; i++) {
      const fx = FOUNTAIN.x - MAP_W / 2 + (i - 1) * 7;
      const fy = FOUNTAIN.y - MAP_H / 2 - 2;
      const drop = sc.add.circle(fx, fy, 2.6, 0xd9ecfa, 0.9);
      root.add(drop);
      this.ambient.push(drop);
      addTw(
        sc.tweens.add({
          targets: drop,
          y: fy - 26,
          alpha: 0,
          scale: 0.6,
          duration: 1300,
          repeat: -1,
          delay: i * 430,
          ease: 'Sine.easeOut',
        }),
      );
    }
    // машинки на главной улице (в обе стороны)
    const car = (delay: number, reverse: boolean): void => {
      const cc = sc.add.container(0, 0);
      const cg = sc.add.graphics();
      cg.fillStyle(0xffffff, 1);
      cg.fillRoundedRect(-9, -5, 18, 10, 4);
      cg.fillStyle(0xf27fa2, 1);
      cg.fillRoundedRect(-5, -3, 8, 6, 2);
      cg.fillStyle(0xfff0a0, 1);
      cg.fillCircle(8, 0, 2.4);
      cc.add(cg);
      root.add(cc);
      this.ambient.push(cc);
      const obj = { t: 0 };
      addTw(
        sc.tweens.add({
          targets: obj,
          t: 1,
          duration: 11000,
          delay,
          repeat: -1,
          onUpdate: () => {
            const t = reverse ? 1 - obj.t : obj.t;
            const x = ROAD.x1 + (ROAD.x2 - ROAD.x1) * t - MAP_W / 2;
            const y = ROAD.y1 + (ROAD.y2 - ROAD.y1) * t - MAP_H / 2 - 7;
            cc.setPosition(x, y);
            cc.setAlpha(t < 0.04 || t > 0.96 ? 0 : 1);
          },
        }),
      );
    };
    car(0, false);
    car(5200, true);
  }

  private stopAmbient(): void {
    for (const t of this.ambientTweens) t.remove();
    this.ambientTweens = [];
    for (const o of this.ambient) o.destroy();
    this.ambient = [];
  }

  /** Слабые устройства: отключаем анимации и параллакс, оставляем статичную карту. */
  private calmDown(): void {
    this.stopAmbient();
    if (this.moveHandler) {
      this.scene.input.off('pointermove', this.moveHandler);
      this.moveHandler = null;
    }
    this.farImg?.setPosition(0, 0);
    this.nearImg?.setPosition(0, 0);
    this.districtLayer?.setPosition(0, 0);
  }

  private attachInput(): void {
    const sc = this.scene;
    this.moveHandler = (p: Phaser.Input.Pointer) => {
      if (!this.farImg || !this.nearImg) return;
      const dx = Phaser.Math.Clamp((p.x - 640) / 640, -1, 1);
      const dy = Phaser.Math.Clamp((p.y - 360) / 360, -1, 1);
      this.farImg.setPosition(-dx * 9, -dy * 5);
      this.nearImg.setPosition(-dx * 4, -dy * 2);
      this.districtLayer?.setPosition(-dx * 2, -dy * 1);
    };
    sc.input.on('pointermove', this.moveHandler);
    // адаптив: если через 2,2 с FPS низкий — гасим анимации
    this.adaptiveTimer = sc.time.delayedCall(2200, () => {
      this.adaptiveTimer = null;
      if (!this.mapRoot) return;
      const fps = sc.game.loop.actualFps;
      if (fps > 0 && fps < 25) this.calmDown();
    });
  }

  /** Выбрать район на карте: зум-фокус и карточка справа. */
  selectDistrict(id: DistrictId): void {
    const target: DistrictId | null = (id as string) === '__overview__' ? null : id;
    if (target === this.selected) return;
    audio.play('click');
    this.selected = target;
    this.updateAllViews();
    this.applyZoom(true);
    this.renderCard();
  }

  private applyZoom(animate: boolean): void {
    const root = this.mapRoot;
    if (!root) return;
    let z = 1;
    let tx = 0;
    let ty = 0;
    if (this.selected) {
      const def = DISTRICT_BY_ID[this.selected];
      z = 1.32;
      const dx = def.map.x - MAP_W / 2;
      const dy = def.map.y - 36 - MAP_H / 2;
      const maxX = (MAP_W / 2) * (z - 1) - 8;
      const maxY = (MAP_H / 2) * (z - 1) - 8;
      tx = Phaser.Math.Clamp(-dx * z, -maxX, maxX);
      ty = Phaser.Math.Clamp(-dy * z + 22, -maxY, maxY);
    }
    const zoomed = z > 1;
    this.zoomed = zoomed;
    this.overviewBtn?.setVisible(zoomed);
    const targetX = MAP_CX + tx;
    const targetY = MAP_CY + ty;
    if (animate) {
      const tw = this.scene.tweens.add({
        targets: root,
        x: targetX,
        y: targetY,
        scale: z,
        duration: 360,
        ease: 'Cubic.easeOut',
      });
      this.tweens.push(tw);
    } else {
      root.setPosition(targetX, targetY);
      root.setScale(z);
    }
  }

  /* ======================================================================
   *  Правая колонка: карточка района и VIP-заказ
   * ==================================================================== */

  private renderCard(): void {
    const c = this.cardC;
    if (!c) return;
    c.removeAll(true);
    const sc = this.scene;
    const d = this.store.data;
    const id: DistrictId = this.selected ?? 'sunny';
    const def = DISTRICT_BY_ID[id];
    addCard(c, sc, CARD_X, CARD_Y, CARD_W, CARD_H, { fill: 0xffffff, fillAlpha: 0.94, border: 0xf0d5c6, radius: 20 });
    const x = CARD_X + 20;
    const w = CARD_W - 40;
    c.add(sc.add.image(x + 20, CARD_Y + 36, def.icon).setDisplaySize(36, 36));
    c.add(addText(sc, x + 48, CARD_Y + 20, def.title, 21, COLORS.brown).setOrigin(0, 0));
    c.add(addText(sc, x + 48, CARD_Y + 48, def.subtitle, 12.5, def.accent, { fontStyle: 'bold' }).setOrigin(0, 0));
    let y = CARD_Y + 76;
    const desc = addText(sc, x, y, def.desc, 12, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: w }, lineSpacing: 1 }).setOrigin(0, 0);
    c.add(desc);
    y += desc.height + 10;

    if (id === 'sunny') {
      this.renderSalonCard(c, x, y, w);
    } else if (!d.branches?.owned?.[id]) {
      this.renderLockedCard(c, x, y, w, def);
    } else {
      this.renderOwnedCard(c, x, y, w, def, d.branches.owned[id]!);
    }
    this.renderVipCard(c);
  }

  private renderSalonCard(c: Phaser.GameObjects.Container, x: number, y: number, w: number): void {
    const sc = this.scene;
    const d = this.store.data;
    c.add(addText(sc, x, y, i18n('Доход салона: +{0} монет/ч', [Math.round(salonRatePerHour(d, this.store.bonuses.rewardMult))]), 18, '#B0791E').setOrigin(0, 0));
    y += 32;
    const lines = [
      i18n('Уровень салона: {0} из {1}', [d.level, MAX_LEVEL]),
      i18n('Помощница Таня, мастера и режим 24/7 работают на всю сеть'),
      i18n('Прокачивается в меню: улучшения, ремонт зон, команда и мебель'),
    ];
    if (!this.selected) {
      const hint = addText(sc, x, y, i18n('Нажмите на район на карте, чтобы открыть филиал или улучшить его'), 13, '#3E9F7C', {
        fontStyle: 'bold',
        wordWrap: { width: w },
        lineSpacing: 1,
      }).setOrigin(0, 0);
      c.add(hint);
      y += hint.height + 8;
    }
    for (const ln of lines) {
      const t = addText(sc, x, y, `• ${ln}`, 12.5, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: w }, lineSpacing: 1 }).setOrigin(0, 0);
      c.add(t);
      y += t.height + 6;
    }
  }

  private renderLockedCard(c: Phaser.GameObjects.Container, x: number, y: number, w: number, def: DistrictDef): void {
    const sc = this.scene;
    const d = this.store.data;
    const chk = this.store.canOpenBranch(def.id);
    const unlocked = d.level >= BRANCHES_UNLOCK_LEVEL;
    c.add(addText(sc, x, y, i18n('Доход на 1 уровне: +{0} монет/ч', [def.baseRate]), 17, '#B0791E').setOrigin(0, 0));
    y += 28;
    c.add(addText(sc, x, y, i18n('Уровней: {0} · мастеров: {1} · скинов: 4', [def.maxLevel, def.staffSlots]), 12.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0));
    y += 24;
    c.add(addText(sc, x, y, i18n('Максимум района: +{0} монет/ч', [maxDistrictRate(def)]), 12.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0));
    y += 30;
    if (!unlocked) {
      addCard(c, sc, x, y, w, 64, { fill: 0xfff8e6, fillAlpha: 0.95, border: 0xf0c060, radius: 16 });
      c.add(addText(sc, x + 14, y + 16, i18n('Сеть откроется на {0} уровне', [BRANCHES_UNLOCK_LEVEL]), 13.5, COLORS.brown).setOrigin(0, 0));
      c.add(addText(sc, x + 14, y + 38, i18n('Сейчас уровень {0} из {1}', [d.level, MAX_LEVEL]), 12, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0));
      return;
    }
    // цена с учётом фонда развития сети
    const fund = Math.max(0, Math.round(d.networkFund ?? 0));
    const fromFund = chk.fromFund;
    const need = chk.needCoins;
    addCard(c, sc, x, y, w, fromFund > 0 ? 86 : 62, { fill: 0xfff8e6, fillAlpha: 0.95, border: 0xf0c060, radius: 16 });
    c.add(addText(sc, x + 14, y + 14, i18n('Цена открытия: {0} монет', [def.cost]), 15, COLORS.brown).setOrigin(0, 0));
    if (fromFund > 0) {
      c.add(addText(sc, x + 14, y + 38, i18n('Из фонда развития сети: {0} · доплата: {1} монет', [fromFund, need]), 12, '#3E9F7C', { fontStyle: 'normal' }).setOrigin(0, 0));
      c.add(addText(sc, x + 14, y + 58, i18n('В фонде: {0} монет', [fund]), 11.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0));
    } else if (d.coins < need) {
      c.add(addText(sc, x + 14, y + 38, i18n('Не хватает {0} монет', [need - d.coins]), 12.5, '#D95F86', { fontStyle: 'bold' }).setOrigin(0, 0));
    } else {
      c.add(addText(sc, x + 14, y + 38, i18n('Хватит монет — можно открывать!'), 12, '#3E9F7C', { fontStyle: 'normal' }).setOrigin(0, 0));
    }
    y += (fromFund > 0 ? 86 : 62) + 14;
    const label = need <= 0 ? i18n('Открыть за счёт фонда') : i18n('Открыть район · {0} монет', [need]);
    const btn = new UIButton(sc, {
      x: x + w / 2,
      y: y + 26,
      w: w,
      h: 52,
      icon: 'icon_home',
      label,
      color: 'gold',
      fontSize: 18,
      radius: 26,
      onClick: () => {
        this.doAction(() => this.store.openBranch(def.id), i18n('Район открыт! Мастера уже работают'));
      },
    });
    btn.setEnabled(chk.ok);
    if (!chk.ok && chk.reason === 'coins') btn.setSublabel(i18n('Не хватает {0} монет', [need - d.coins]));
    c.add(btn);
    y += 66;
    c.add(addText(sc, x, y, i18n('Фонд развития сети из вкладки «Развитие сети» списывается первым'), 11.5, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: w }, lineSpacing: 1 }).setOrigin(0, 0));
  }

  private renderOwnedCard(c: Phaser.GameObjects.Container, x: number, y: number, w: number, def: DistrictDef, st: BranchState): void {
    const sc = this.scene;
    const d = this.store.data;
    const id = def.id;
    const rate = branchRate(d, id);
    const boom = isBoom(d, id);
    c.add(addText(sc, x, y, i18n('Доход района: +{0} монет/ч', [rate]), 18, '#B0791E').setOrigin(0, 0));
    if (boom) {
      c.add(addText(sc, x + w, y + 4, i18n('Бум +{0}%', [Math.round((BOOM_MULT - 1) * 100)]), 12.5, '#D98A1E', { fontStyle: 'bold' }).setOrigin(1, 0));
    }
    y += 32;

    // 1) уровень точки
    const lvlCost = branchLevelCost(def, st.level);
    const baseNow = Math.round(def.baseRate * (1 + def.lvlStep * (st.level - 1)));
    const baseNext = st.level < def.maxLevel ? Math.round(def.baseRate * (1 + def.lvlStep * st.level)) : baseNow;
    this.actionRow(
      c,
      x,
      y,
      w,
      i18n('Уровень точки {0} из {1}', [st.level, def.maxLevel]),
      lvlCost === null ? i18n('база {0} монет/ч · максимум', [baseNow]) : i18n('база {0} → {1} монет/ч', [baseNow, baseNext]),
      lvlCost === null ? i18n('Максимум') : i18n('Улучшить · {0}', [lvlCost]),
      lvlCost === null ? 'cream' : 'mint',
      lvlCost !== null && d.coins >= lvlCost,
      () => this.doAction(() => this.store.upgradeBranch(id), i18n('Уровень точки повышен')),
    );
    y += 44;

    // 2) персонал: наём и обучение
    for (let slot = 0; slot < def.staffSlots; slot++) {
      const tl = st.staff[slot] ?? 0;
      const hire = branchHireCost(def, st, slot);
      const train = branchTrainCost(def, st, slot);
      const sRate = Math.round(def.staffRate[slot] * (1 + 0.25 * Math.max(0, tl - 1)));
      if (tl <= 0) {
        this.actionRow(
          c,
          x,
          y,
          w,
          i18n('Мастер · слот {0}: свободно', [slot + 1]),
          i18n('найм даст +{0} монет/ч', [def.staffRate[slot]]),
          hire === null ? i18n('—') : i18n('Нанять · {0}', [hire]),
          'pink',
          hire !== null && d.coins >= hire,
          () => this.doAction(() => this.store.hireBranchStaff(id, slot), i18n('Мастер нанят')),
        );
      } else if (train === null) {
        this.actionRow(
          c,
          x,
          y,
          w,
          i18n('Мастер · слот {0} · обучение {1}/{2}', [slot + 1, tl, def.staffMaxLevel]),
          i18n('+{0} монет/ч · максимум', [sRate]),
          i18n('Мастер'),
          'cream',
          false,
          () => undefined,
        );
      } else {
        const nextRate = Math.round(def.staffRate[slot] * (1 + 0.25 * tl));
        this.actionRow(
          c,
          x,
          y,
          w,
          i18n('Мастер · слот {0} · обучение {1}/{2}', [slot + 1, tl, def.staffMaxLevel]),
          i18n('+{0} → +{1} монет/ч', [sRate, nextRate]),
          i18n('Обучить · {0}', [train]),
          'lavender',
          d.coins >= train,
          () => this.doAction(() => this.store.trainBranchStaff(id, slot), i18n('Мастер обучен')),
        );
      }
      y += 42;
    }
    y += 4;

    // 3) скин и вывеска
    c.add(addText(sc, x, y, i18n('Скин и вывеска'), 13, COLORS.brown).setOrigin(0, 0));
    c.add(addText(sc, x + w, y + 1, i18n('+к доходу района навсегда'), 11, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0));
    y += 20;
    const sw = 84;
    const gap = 6;
    def.skins.forEach((skin, i) => {
      const cur = st.skin === skin.id;
      const cost = branchSkinCost(def, st, skin.id);
      const label = skin.bonus > 0 ? `${skin.title} +${Math.round(skin.bonus * 100)}%` : skin.title;
      const btn = new UIButton(sc, {
        x: x + i * (sw + gap) + sw / 2,
        y: y + 17,
        w: sw,
        h: 34,
        label,
        color: cur ? 'gold' : 'cream',
        fontSize: 12,
        radius: 17,
        onClick: () => {
          if (cur) return;
          const costNow = branchSkinCost(def, st, skin.id);
          if (costNow === null) {
            this.doAction(() => this.store.setBranchSkin(id, skin.id), i18n('Скин установлен'));
          } else if (d.coins < costNow) {
            audio.play('error');
            this.toast(i18n('Не хватает {0} монет', [costNow - d.coins]));
          } else {
            this.doAction(() => this.store.setBranchSkin(id, skin.id), i18n('Скин установлен'));
          }
        },
      });
      btn.setEnabled(cur || cost === null || d.coins >= cost);
      c.add(btn);
      // цветной маркер скина — в верхнем левом уголке кнопки, чтобы не наезжать на подпись
      const dot = sc.add.graphics();
      dot.fillStyle(skinColor(def, skin.id), 1);
      dot.fillCircle(x + i * (sw + gap) + 9, y + 5, 4);
      c.add(dot);
    });
    y += 46;
    c.add(
      addText(sc, x, y, i18n('Наём нового мастера выгоднее, чем докачивать одного до максимума: каждый уровень обучения даёт +25% к ставке мастера'), 11, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: w },
        lineSpacing: 1,
      }).setOrigin(0, 0),
    );
  }

  private actionRow(
    c: Phaser.GameObjects.Container,
    x: number,
    y: number,
    w: number,
    label: string,
    sub: string,
    btnLabel: string,
    color: 'pink' | 'mint' | 'lavender' | 'gold' | 'cream' | 'danger' | 'sky',
    enabled: boolean,
    onClick: () => void,
  ): void {
    const sc = this.scene;
    c.add(addText(sc, x, y + 6, label, 12.5, COLORS.brown).setOrigin(0, 0));
    c.add(addText(sc, x, y + 24, sub, 11, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0));
    const btn = new UIButton(sc, { x: x + w - 78, y: y + 19, w: 156, h: 34, label: btnLabel, color, fontSize: 13.5, radius: 17, onClick });
    btn.setEnabled(enabled);
    c.add(btn);
  }

  /** Карточка VIP-заказа сети под карточкой района. */
  private renderVipCard(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    const vs = this.store.vipOrder();
    addCard(c, sc, CARD_X, VIP_Y, CARD_W, VIP_H, { fill: 0xfff8e6, fillAlpha: 0.95, border: 0xf0c060, radius: 18 });
    const x = CARD_X + 16;
    const w = CARD_W - 32;
    if (!vs.district) {
      c.add(addText(sc, x, VIP_Y + 12, i18n('VIP-заказ сети'), 15, COLORS.brown).setOrigin(0, 0));
      c.add(
        addText(sc, x, VIP_Y + 34, i18n('Появится, когда откроете первый филиал: гость из лучшего района и крупный гонорар за личный визит'), 11.5, COLORS.brownSoft, {
          fontStyle: 'normal',
          wordWrap: { width: w },
          lineSpacing: 1,
        }).setOrigin(0, 0),
      );
      return;
    }
    c.add(addText(sc, x, VIP_Y + 12, i18n('VIP-заказ · {0}', [vs.district.title]), 15, '#B0791E').setOrigin(0, 0));
    if (vs.available) {
      c.add(addText(sc, x, VIP_Y + 31, i18n('Гонорар за личный визит: +{0} · делегировать: +{1}', [vs.manualReward, vs.delegateReward]), 11.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0));
      const manualBtn = new UIButton(sc, {
        x: x + 89,
        y: VIP_Y + 64,
        w: 178,
        h: 30,
        label: i18n('Провести самому'),
        color: 'pink',
        fontSize: 13,
        radius: 15,
        onClick: () => {
          if (this.store.startVipOrderManual()) {
            audio.play('click');
            this.opts.onStartVip();
          }
        },
      });
      const delegBtn = new UIButton(sc, {
        x: x + w - 89,
        y: VIP_Y + 64,
        w: 178,
        h: 30,
        label: i18n('Делегировать +{0}', [vs.delegateReward]),
        color: 'cream',
        fontSize: 12.5,
        radius: 15,
        onClick: () => {
          const got = this.store.delegateVipOrder();
          if (got !== null) {
            audio.play('coin');
            this.opts.onCoins?.();
            this.toast(i18n('VIP-заказ делегирован: +{0} монет', [got]), 'icon_coin');
            this.afterAction();
          }
        },
      });
      c.add(manualBtn);
      c.add(delegBtn);
    } else if (vs.manualPending) {
      c.add(addText(sc, x, VIP_Y + 34, i18n('Заказ взят: следующий гость в салоне — VIP-заказ сети (+{0} монет)', [vs.manualReward]), 11.5, '#3E9F7C', { fontStyle: 'normal', wordWrap: { width: w - 150 }, lineSpacing: 1 }).setOrigin(0, 0));
      const go = new UIButton(sc, {
        x: x + w - 70,
        y: VIP_Y + 50,
        w: 140,
        h: 34,
        label: i18n('В салон'),
        color: 'pink',
        fontSize: 14,
        radius: 17,
        onClick: () => this.opts.onStartVip(),
      });
      c.add(go);
    } else {
      const sameDay = this.store.data.branches?.vip?.day === this.store.data.day;
      const count = sameDay ? (this.store.data.branches?.vip?.count ?? 0) : 0;
      let sub: string;
      if (count >= 3) sub = i18n('На сегодня VIP-заказы закончились — ждём новый день');
      else {
        const mins = Math.max(1, Math.ceil(vs.remainingMs / 60000));
        sub = i18n('Следующий VIP-заказ через {0} ч {1} мин', [Math.floor(mins / 60), mins % 60]);
      }
      c.add(addText(sc, x, VIP_Y + 38, sub, 12, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0));
    }
  }

  /* ======================================================================
   *  Действия
   * ==================================================================== */

  private toast(msg: string, icon = 'icon_trophy'): void {
    showToast(this.scene, msg, { icon, color: 'gold', y: 96, duration: 2000 });
  }

  private doAction(fn: () => boolean, okMsg: string): void {
    const ok = fn();
    if (!ok) {
      audio.play('error');
      this.toast(i18n('Не хватает монет'), 'icon_coin');
      return;
    }
    audio.play('coin');
    this.toast(okMsg, 'icon_check');
    this.afterAction();
  }

  /** После покупки: награды достижений, обновление карты, карточки и сводки. */
  private afterAction(): void {
    this.opts.onCoins?.();
    const fresh = this.store.ensureAchievements();
    for (const f of fresh) {
      const def = ACHIEVEMENT_BY_ID[f.id];
      this.toast(i18n('Достижение «{0}»: {1} · +{2} монет', [def?.title ?? f.id, tierName(f.tier), f.reward]));
    }
    this.updateAllViews();
    this.renderCard();
    this.updateSummary();
  }
}

/** Максимальный доход района в час (все уровни, мастера и люкс-скин, без бума) — для витрины. */
function maxDistrictRate(def: DistrictDef): number {
  const base = def.baseRate * (1 + def.lvlStep * (def.maxLevel - 1));
  let staff = 0;
  for (let i = 0; i < def.staffSlots; i++) staff += def.staffRate[i] * (1 + 0.25 * (def.staffMaxLevel - 1));
  return Math.round((base + staff) * 1.15);
}
