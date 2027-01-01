import Phaser from 'phaser';
import { addText, COLORS, drawPanel, UIButton, type ModalHost } from './widgets';
import { AGE_RATING, COMPANY_NAME, COMPANY_TAGLINE, GAME_NAME, LEGAL_SHORT } from '../company';
import { APP_VERSION } from '../version';
import { i18n } from '../i18n';

interface HowToRow {
  icon: string;
  color: number;
  title: string;
  text: string;
}

const ROWS: HowToRow[] = [
  {
    icon: 'icon_clipper',
    color: 0xffdfe8,
    title: i18n('Разные процедуры ухода'),
    text: i18n('У каждого гостя свой маршрут: глазки и ушки, коготки (жми на лапки), стрижка, ножницы, мытьё, уход, вытирание и сушка. Води инструментом — просто зажать и держать недостаточно!'),
  },
  {
    icon: 'icon_gift',
    color: 0xe4f6ee,
    title: i18n('Свобода выбора: лавка мелочей'),
    text: i18n('В «Ремонт → Лавка» покупай средства ухода, лакомства, игрушки и украшения или бери набор за рекламу. Угощай и играй в процессе, выбирай средство и финальный бантик — это бонусы к опыту, репутации и чаевым!'),
  },
  {
    icon: 'icon_heart',
    color: 0xffe3ec,
    title: i18n('Успокаивай питомца'),
    text: i18n('Нажимай на сердечко рядом с питомцем (или жми Пробел). Следи, чтобы шкала спокойствия не опустела.'),
  },
  {
    icon: 'icon_cabinet',
    color: 0xe8e1ff,
    title: i18n('Выбирай способ сушки'),
    text: i18n('Фен быстрый, но шумный. Тихий сушильный шкаф медленнее, зато не пугает и успокаивает.'),
  },
  {
    icon: 'icon_warning',
    color: 0xfff0d2,
    title: i18n('Характер, пожелания и события'),
    text: i18n('У гостя есть характер и личное пожелание на визит (у VIP — два): выполнишь — больше чаевых, опыта и интереса клиентов. Со 2-го дня у каждой смены своё событие: щедрые чаевые, спа-день, день желаний или VIP-гость!'),
  },
  {
    icon: 'icon_coin',
    color: 0xfff3c4,
    title: i18n('Развивай салон и репутацию'),
    text: i18n('Звёзды держат репутацию (3★ без паник), а выше её поднимают украшения, средства ухода, мебель и эксклюзивные гости; пожелания и уход растят интерес клиентов — больше гостей, эксклюзивов, VIP и чаевых. В свободную минутку загляни в «Игровой уголок»: «Три в ряд», «Блоки» и «Пазл» — бесконечные партии, рекорды по очкам и монеты за результативные партии. Салон листай перетаскиванием, кнопка справа вернёт общий вид.'),
  },
];

/** Содержимое окна «Как играть» (используется и в меню, и на паузе). */
export function buildHowTo(content: Phaser.GameObjects.Container, w: number, h: number): void {
  const scene = content.scene;
  const title = addText(scene, 0, -h / 2 + 46, i18n('Как играть'), 38, COLORS.pinkDeep);
  title.setOrigin(0.5);
  content.add(title);

  const startY = -h / 2 + 106;
  const step = 77;
  ROWS.forEach((row, i) => {
    const y = startY + i * step;
    const g = scene.add.graphics();
    g.fillStyle(row.color, 1);
    g.fillCircle(-w / 2 + 78, y, 34);
    g.lineStyle(3, 0xffffff, 0.9);
    g.strokeCircle(-w / 2 + 78, y, 34);
    content.add(g);
    const icon = scene.add.image(-w / 2 + 78, y, row.icon);
    icon.setDisplaySize(42, 42);
    content.add(icon);

    const t = addText(scene, -w / 2 + 132, y - 24, row.title, 22, COLORS.brown);
    content.add(t);
    const d = addText(scene, -w / 2 + 132, y + 4, row.text, 16, COLORS.brownSoft, {
      fontStyle: 'normal',
      wordWrap: { width: w - 190 },
      lineSpacing: 2,
    });
    content.add(d);
  });
}

/** Открывает окно «Как играть» с кнопкой «Понятно». */
export function openHowToModal(modal: ModalHost, scene: Phaser.Scene, onDone: () => void, w = 900, h = 640): void {
  modal.open({
    name: 'howto',
    w,
    h,
    build: (content) => {
      buildHowTo(content, w, h);
      const btn = new UIButton(scene, {
        x: 0,
        y: h / 2 - 52,
        w: 260,
        h: 62,
        label: i18n('Понятно'),
        color: 'pink',
        fontSize: 26,
        onClick: () => {
          modal.close();
          onDone();
        },
      });
      content.add(btn);
      modal.primaryAction = () => {
        modal.close();
        onDone();
      };
    },
  });
}

/** Заголовок модалки с разделителем. */
export function addModalHeader(
  content: Phaser.GameObjects.Container,
  scene: Phaser.Scene,
  w: number,
  h: number,
  title: string,
  subtitle?: string,
): void {
  const t = addText(scene, 0, -h / 2 + 42, title, 34, COLORS.pinkDeep);
  t.setOrigin(0.5);
  content.add(t);
  let lineY = -h / 2 + 70;
  if (subtitle) {
    // v1.26: подпись позиционируется от фактической высоты заголовка, а не фиксированным шагом:
    // при шрифте 34 px шаг 32 px ставил подпись вплотную к нижней части букв (дескрипторы «р/у/д»
    // визуально наезжали на строку под заголовком)
    const s = addText(scene, 0, 0, subtitle, 16, COLORS.brownSoft, { fontStyle: 'normal' });
    s.setOrigin(0.5);
    s.setPosition(0, t.y + t.height / 2 + 6 + s.height / 2);
    content.add(s);
    lineY = s.y + s.height / 2 + 8;
  }
  const line = scene.add.graphics();
  line.lineStyle(2.5, 0xf3d8c9, 1);
  line.lineBetween(-w / 2 + 44, lineY, w / 2 - 44, lineY);
  content.add(line);
}

/** Круглая кнопка-крестик для угла модального окна. */
export function addCloseButton(content: Phaser.GameObjects.Container, scene: Phaser.Scene, w: number, h: number, onClick: () => void): UIButton {
  const btn = new UIButton(scene, {
    x: w / 2 - 46,
    y: -h / 2 + 44,
    w: 48,
    h: 48,
    icon: 'icon_close',
    color: 'cream',
    radius: 24,
    onClick,
  });
  content.add(btn);
  return btn;
}

/** Полупрозрачная карточка внутри модального окна (левый верхний угол x,y). */
export function addCard(
  content: Phaser.GameObjects.Container,
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { fill?: number; fillAlpha?: number; border?: number; radius?: number } = {},
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  drawPanel(g, x, y, w, h, {
    fill: opts.fill ?? 0xffffff,
    fillAlpha: opts.fillAlpha ?? 0.78,
    border: opts.border ?? 0xf0d5c6,
    radius: opts.radius ?? 20,
    shadow: false,
    highlight: false,
    strokeWidth: 2.5,
  });
  content.add(g);
  return g;
}

/* =========================================================================
 *  Окно «Об игре» (v1.14, Этап 4): издатель Easy Dopamine Games, рейтинг,
 *  конфиденциальность, реклама и покупки, поддержка.
 * ========================================================================= */

export interface AboutOptions {
  /** Кнопка «Назад» (например, возврат к экрану согласия при первом запуске во VK). */
  onBack?: () => void;
  /** Показать кнопку «Сообщество игры», если задана ссылка поддержки. */
  onSupport?: () => void;
}

export function openAboutModal(modal: ModalHost, scene: Phaser.Scene, opts: AboutOptions = {}): void {
  const w = 780;
  // v1.25: текст о таблице лидеров добавил пару строк — окно чуть выше, блоки компактнее
  const h = 704;
  modal.open({
    name: 'about',
    w,
    h,
    dismissible: true,
    // закрытие любым способом (крестик, Esc, клик по фону, кнопка) возвращает на экран согласия
    onClose: () => opts.onBack?.(),
    build: (content) => {
      addModalHeader(content, scene, w, h, i18n('Об игре'));
      addCloseButton(content, scene, w, h, () => modal.close());
      const left = -w / 2 + 44;
      const full = w - 88;

      // шапка: эмблема-лапка, название, версия и возрастной рейтинг
      const badge = scene.add.graphics();
      badge.fillStyle(0xffd6e1, 1);
      badge.fillCircle(left + 34, -h / 2 + 128, 34);
      badge.lineStyle(3, 0xffffff, 0.95);
      badge.strokeCircle(left + 34, -h / 2 + 128, 34);
      content.add(badge);
      content.add(scene.add.image(left + 34, -h / 2 + 128, 'icon_paw').setDisplaySize(40, 40));
      content.add(addText(scene, left + 84, -h / 2 + 114, GAME_NAME, 22, COLORS.brown).setOrigin(0, 0.5));
      content.add(
        addText(scene, left + 84, -h / 2 + 142, i18n('Версия {0} · возрастной рейтинг {1}', [APP_VERSION, AGE_RATING]), 14.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5),
      );

      // разработчик
      const dy = -h / 2 + 176;
      const g = scene.add.graphics();
      g.fillStyle(0xf3efff, 0.95);
      g.fillRoundedRect(left, dy, full, 62, 16);
      g.lineStyle(2.5, 0xd3c6f2, 1);
      g.strokeRoundedRect(left, dy, full, 62, 16);
      content.add(g);
      content.add(addText(scene, left + 18, dy + 20, i18n('Разработчик: {0}', [COMPANY_NAME]), 18, '#6A54B0').setOrigin(0, 0.5));
      content.add(addText(scene, left + 18, dy + 44, COMPANY_TAGLINE, 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));

      // разделы-пояснения
      const blocks: Array<{ title: string; text: string }> = [
        {
          title: i18n('Что это за игра'),
          text: i18n('Уютная 2D-игра про груминг-салон: стригите, мойте и наряжайте питомцев, обустраивайте зал, играйте в мини-игры и собирайте коллекцию. Работает без интернета, прогресс сохраняется автоматически.'),
        },
        { title: i18n('Конфиденциальность'), text: LEGAL_SHORT.privacy },
        { title: i18n('Реклама и покупки'), text: `${LEGAL_SHORT.ads} ${LEGAL_SHORT.purchases}` },
        {
          title: i18n('Поддержка'),
          text: opts.onSupport
            ? i18n('Вопросы, идеи и сообщения об ошибках — в официальном сообществе разработчика Easy Dopamine Games (кнопка ниже).')
            : i18n('Вопросы, идеи и сообщения об ошибках — в официальном сообществе разработчика на площадке, где вы играете.'),
        },
      ];
      let y = dy + 76;
      for (const b of blocks) {
        content.add(addText(scene, left + 4, y, b.title, 15.5, COLORS.brown).setOrigin(0, 0));
        const t = addText(scene, left + 4, y + 21, b.text, 13, COLORS.brownSoft, {
          fontStyle: 'normal',
          wordWrap: { width: full - 8 },
          lineSpacing: 1,
        });
        content.add(t);
        y += 21 + Math.ceil(t.height) + 5;
      }
      content.add(
        addText(scene, 0, h / 2 - 92, `© ${COMPANY_NAME} · ${AGE_RATING} · ${LEGAL_SHORT.consent}`, 11.5, '#9A7C6A', {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: full - 20 },
          lineSpacing: 1,
        }).setOrigin(0.5, 0),
      );

      const btn = new UIButton(scene, {
        x: opts.onSupport ? -130 : 0,
        y: h / 2 - 38,
        w: opts.onSupport ? 220 : 260,
        h: 46,
        label: opts.onBack ? i18n('Назад') : i18n('Понятно'),
        color: opts.onBack ? 'cream' : 'pink',
        fontSize: 21,
        onClick: () => modal.close(),
      });
      content.add(btn);
      if (opts.onSupport) {
        content.add(
          new UIButton(scene, {
            x: 120,
            y: h / 2 - 38,
            w: 250,
            h: 46,
            icon: 'icon_friends',
            label: i18n('Сообщество'),
            color: 'lavender',
            fontSize: 19,
            onClick: () => {
              modal.close();
              opts.onSupport?.();
            },
          }),
        );
      }
      modal.primaryAction = () => modal.close();
    },
  });
}
