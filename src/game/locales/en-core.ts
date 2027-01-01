/**
 * Английские переводы: общие экраны (меню, «Как играть», «Об игре», настройки, правовые тексты).
 * Ключ — точный русский текст из кода; подстановки — {0}, {1}, … .
 */
export const EN_CORE: Record<string, string> = {
  // --- издатель и правовые тексты (company.ts) ---
  'Маленькие игры с большой заботой': 'Small games with a lot of care',
  'Груминг-салон «Лапки и бантики»': 'Grooming Salon “Paws & Bows”',
  'Груминг-салон «Лапки и бантики» — уютная 2D-игра от Easy Dopamine Games: стрижка, мытьё, сушка и забота о питомцах.':
    'Grooming Salon “Paws & Bows” — a cosy 2D game by Easy Dopamine Games: haircuts, baths, drying and pet care.',
  'Лапки и бантики': 'Paws & Bows',
  '6+ · без насилия, азартных игр и покупок, влияющих на исход': '6+ · no violence, gambling or purchases that affect the outcome',
  'Игра не собирает персональные данные, не требует регистрации и не использует сторонние трекеры. Прогресс хранится на устройстве, а при запуске через площадку — ещё и в её облачном хранилище, чтобы он был доступен на всех ваших устройствах. Таблица лидеров мини-игр работает на сервере Supabase: туда отправляются только выбранный вами ник, обезличенный идентификатор игрока и лучшие счёты — и только если вы задали ник.':
    'The game does not collect personal data, does not require registration and uses no third-party trackers. Progress is stored on your device and, when launched via a platform, also in its cloud storage so it is available on all your devices. The mini-game leaderboard runs on a Supabase server: only your chosen nickname, an anonymous player id and your best scores are sent there — and only if you set a nickname.',
  'Реклама показывается только средствами площадки: по вашей кнопке за бонус или в паузах между днями. Внутри игры нет сторонних рекламных сетей и скрытых платежей.':
    'Ads are shown only through the platform: by your button for a bonus or between days. There are no third-party ad networks or hidden payments inside the game.',
  'Необязательные покупки за виртуальные голоса есть только на площадке, которая их поддерживает (сейчас — ВКонтакте), и только по вашему явному согласию. В обычной версии и в приложении для магазинов покупок нет.':
    'Optional purchases for virtual votes are available only on platforms that support them (currently VKontakte) and only with your explicit consent. The web version and the store app have no purchases.',
  'Нажимая «Принять», вы соглашаетесь с правилами использования игры и политикой конфиденциальности. Прогресс сохраняется автоматически; удалить его можно кнопкой «Сброс прогресса» в меню.':
    'By tapping “Accept”, you agree to the game’s Terms of Use and Privacy Policy. Progress is saved automatically; you can erase it with the “Reset progress” button in the menu.',

  // --- экономика: набор мастера (data/economy.ts) ---
  'Набор мастера': 'Master’s Kit',
  'Монеты и запас товаров для идеального визита': 'Coins and a stock of supplies for the perfect visit',
  'Покупка за голоса VK (VK Votes) — необязательна и ни на что не влияет: всё в игре можно получить бесплатно.':
    'Purchase with VK Votes is optional and affects nothing: everything in the game can be earned for free.',

  // --- загрузочный экран (BootScene) ---
  'Лапки и бантики 0123456789': 'Paws & Bows 0123456789',

  // --- главное меню и окна (MenuScene) ---
  'Обновить до v{0}': 'Update to v{0}',
  'Доступно обновление': 'Update available',
  'Вышла версия {0} (у вас {1}).\nОна установится поверх текущей — прогресс и монеты сохранятся!':
    'Version {0} is out (you have {1}).\nIt will install over the current one — progress and coins will be kept!',
  'Обновить сейчас': 'Update now',
  Позже: 'Later',
  'Скачиваем…': 'Downloading…',
  'Установка откроется автоматически': 'The installer will open automatically',
  'Не удалось запустить загрузку — попробуйте позже': 'Could not start the download — please try again later',
  'Уровень {0}': 'Level {0}',
  'Добро пожаловать!': 'Welcome!',
  'Разработчик — {0} · возрастной рейтинг {1}': 'Developer — {0} · age rating {1}',
  'Принять и играть': 'Accept and play',
  'Об игре и документах': 'About & documents',
  '{0} ч': '{0} h',
  '{0} мин': '{0} min',
  'помощница Таня заработала': 'assistant Tanya earned',
  'ночная смена 24/7 принесла': 'the 24/7 night shift brought in',
  'С возвращением!': 'Welcome back!',
  'Пока вас не было ({0}), {1}': 'While you were away ({0}), {1}',
  '{0} монет': '{0} coins',
  'Ставка ≈ {0} монет/ч · лимит {1} ч{2}{3}': 'Rate ≈ {0} coins/h · cap {1} h{2}{3}',
  ' (накоплено по максимуму)': ' (capped at maximum)',
  ' · режим 24/7 ×1.25': ' · 24/7 mode ×1.25',
  'Нанять помощницу и включить 24/7 — доход будет копиться быстрее!': 'Hire the assistant and unlock 24/7 — income will build up faster!',
  'Зачислено +{0} монет!': 'Credited +{0} coins!',
  '×2 за рекламу: {0} монет': '×2 for an ad: {0} coins',
  'Реклама сейчас недоступна — попробуйте позже': 'Ads are unavailable right now — please try again later',
  'Забрать {0}': 'Collect {0}',
  'Ежедневный подарок': 'Daily gift',
  'Серия визитов: {0}-й день подряд · заходите каждый день, и подарок растёт!': 'Visit streak: day {0} in a row · come back every day and the gift grows!',
  'Ежедневный подарок: +{0} монет!': 'Daily gift: +{0} coins!',
  'Забрать {0} монет': 'Collect {0} coins',
  'ГРУМИНГ-САЛОН': 'GROOMING SALON',
  Играть: 'Play',
  'День {0} · уровень {1}': 'Day {0} · level {1}',
  'Как играть': 'How to play',
  'Сброс прогресса': 'Reset progress',
  'Игровой уголок': 'Game Corner',
  'Рекорды VK': 'VK Leaderboard',
  Друзья: 'Friends',
  Поделиться: 'Share',
  Звук: 'Sound',
  'Язык: {0}': 'Language: {0}',
  Готово: 'Done',
  'Сбросить весь прогресс?': 'Reset all progress?',
  'Монеты, уровень салона, улучшения, задания и помощница будут удалены безвозвратно.': 'Coins, salon level, upgrades, tasks and the assistant will be deleted for good.',
  Отмена: 'Cancel',
  Сбросить: 'Reset',

  // --- панель аналитики для тестеров (Analytics.ts, ?stats=1) ---
  'СЕССИИ: {0} · дней: {1} · возврат D1: {2}\n': 'SESSIONS: {0} · days: {1} · D1 return: {2}\n',
  да: 'yes',
  нет: 'no',
  'ср. сессия: {0} с · всего: {1} мин\n': 'avg session: {0} s · total: {1} min\n',
  'меню готово: {0} мс · 1-й визит: {1} с\n': 'menu ready: {0} ms · 1st visit: {1} s\n',
  '1-й день: {0} с · 1-я мини-игра: {1} с\n': '1st day: {0} s · 1st mini-game: {1} s\n',
  'визитов: {0} · дней: {1} · макс. ур.: {2}\n': 'visits: {0} · days: {1} · max level: {2}\n',
  'счётчики: {0}': 'counters: {0}',

  // --- запасные подписи (Save.ts) ---
  Задание: 'Task',
  Заказ: 'Order',

  // --- «Как играть» и «Об игре» (ui/infoModals.ts) ---
  'Разные процедуры ухода': 'A variety of care steps',
  'У каждого гостя свой маршрут: глазки и ушки, коготки (жми на лапки), стрижка, ножницы, мытьё, уход, вытирание и сушка. Води инструментом — просто зажать и держать недостаточно!':
    'Every guest has their own route: eyes and ears, nails (tap the paws), haircut, scissors, bath, care, towel and drying. Move the tool around — just holding the button is not enough!',
  'Свобода выбора: лавка мелочей': 'Freedom of choice: the little shop',
  'В «Ремонт → Лавка» покупай средства ухода, лакомства, игрушки и украшения или бери набор за рекламу. Угощай и играй в процессе, выбирай средство и финальный бантик — это бонусы к опыту, репутации и чаевым!':
    'In “Repair → Shop” buy care products, treats, toys and accessories — or grab a free set for watching an ad. Treat and play with your pet along the way, pick a care product and a finishing bow: they boost XP, reputation and tips!',
  'Успокаивай питомца': 'Keep your pet calm',
  'Нажимай на сердечко рядом с питомцем (или жми Пробел). Следи, чтобы шкала спокойствия не опустела.': 'Tap the heart next to the pet (or press Space). Do not let the calm meter run empty.',
  'Выбирай способ сушки': 'Choose how to dry',
  'Фен быстрый, но шумный. Тихий сушильный шкаф медленнее, зато не пугает и успокаивает.': 'The dryer is fast but noisy. The quiet drying cabinet is slower, yet it does not scare the pet — it soothes them instead.',
  'Характер, пожелания и события': 'Personality, wishes and events',
  'У гостя есть характер и личное пожелание на визит (у VIP — два): выполнишь — больше чаевых, опыта и интереса клиентов. Со 2-го дня у каждой смены своё событие: щедрые чаевые, спа-день, день желаний или VIP-гость!':
    'Every guest has a personality and a personal wish for the visit (VIPs have two): fulfil it for extra tips, XP and client interest. Starting from day 2 every shift has its own event: generous tips, spa day, wish day or a VIP guest!',
  'Развивай салон и репутацию': 'Grow your salon and reputation',
  'Звёзды поднимают репутацию, а пожелания и уход — интерес клиентов: больше гостей, эксклюзивов, VIP и чаевых. В свободную минутку загляни в «Игровой уголок»: «Три в ряд», «Блоки» и «Пазл» — бесконечные партии, рекорды по очкам и монеты за результативные партии. Салон листай перетаскиванием, кнопка справа вернёт общий вид.':
    'Stars raise your reputation, while wishes and care raise client interest: more guests, exclusives, VIPs and tips. In your free minute drop by the Game Corner: Match-3, Blocks and Puzzle — endless rounds, high scores and coins for scoring games. Drag to pan the salon; the button on the right brings back the overview.',
  Понятно: 'Got it',
  'Об игре': 'About',
  'Версия {0} · возрастной рейтинг {1}': 'Version {0} · age rating {1}',
  'Разработчик: {0}': 'Developer: {0}',
  'Что это за игра': 'What this game is',
  'Уютная 2D-игра про груминг-салон: стригите, мойте и наряжайте питомцев, обустраивайте зал, играйте в мини-игры и собирайте коллекцию. Работает без интернета, прогресс сохраняется автоматически.':
    'A cosy 2D game about a grooming salon: trim, wash and dress up pets, furnish the room, play mini-games and fill your collection. Works offline, progress saves automatically.',
  Конфиденциальность: 'Privacy',
  'Реклама и покупки': 'Ads and purchases',
  Поддержка: 'Support',
  'Вопросы, идеи и сообщения об ошибках — в официальном сообществе разработчика Easy Dopamine Games (кнопка ниже).':
    'Questions, ideas and bug reports are welcome in the official Easy Dopamine Games community (button below).',
  'Вопросы, идеи и сообщения об ошибках — в официальном сообществе разработчика на площадке, где вы играете.':
    'Questions, ideas and bug reports are welcome in the official developer community on the platform you are playing on.',
  Сообщество: 'Community',
  Назад: 'Back',

  // --- звук (ui/soundPanel.ts) ---
  Музыка: 'Music',
  Эффекты: 'Effects',
  'Звук выключен': 'Sound off',
  'Звук включён': 'Sound on',

  // --- v1.32 ---
  'Звёзды держат репутацию (3★ без паник), а выше её поднимают украшения, средства ухода, мебель и эксклюзивные гости; пожелания и уход растят интерес клиентов — больше гостей, эксклюзивов, VIP и чаевых. В свободную минутку загляни в «Игровой уголок»: «Три в ряд», «Блоки» и «Пазл» — бесконечные партии, рекорды по очкам и монеты за результативные партии. Салон листай перетаскиванием, кнопка справа вернёт общий вид.': 'Stars hold your reputation (3★ with no panic), while accessories, care products, furniture and exotic guests lift it higher; wishes and care grow client interest — more guests, exotic clients, VIPs and tips. In your spare minute visit the Game Corner: Match-3, Blocks and Puzzle — endless rounds, score records and coins for scoring rounds. Pan the salon by dragging; the button on the right restores the overview.',

  // --- v1.33: «Мои филиалы» — окно возвращения и разбивка дохода ---
  'филиалы сети заработали': 'your network branches earned',
  'салон и филиалы сети заработали': 'your salon and network branches earned',
  '{0}: +{1}': '{0}: +{1}',
};
