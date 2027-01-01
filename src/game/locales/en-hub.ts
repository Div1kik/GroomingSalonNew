/**
 * Английский словарь раздела «Рейтинги и достижения» (v1.31): хаб, достижения со
 * ступенями, ранги легенды, развитие сети, экстра-награды мини-игр и утешительный
 * бонус недели.
 */
export const EN_HUB: Record<string, string> = {
  // --- категории и достижения (data/achievements.ts) ---
  Груминг: 'Grooming',
  Команда: 'Team',
  'Мини-игры': 'Mini-games',
  Гости: 'Guests',
  'Обслуживайте питомцев — каждая пара лапок в надёжных руках': 'Groom pets — every pair of paws is safe in your hands',
  'Мастер трёх звёзд': 'Three-star master',
  'Получайте 3★ за заказы — идеальный визит без единой паники': 'Earn 3★ for orders — a perfect visit with no panic at all',
  'Тонкая работа': 'Fine work',
  'Выполняйте процедуры ухода: глазки, коготки, ножницы, средства': 'Perform care procedures: eyes, nails, scissors, products',
  'Идеальная смена': 'Perfect shift',
  'Проводите идеальные дни — 3+ клиента и ни одной паники': 'Have perfect days — 3+ clients and no panic',
  'Элитный мастер': 'Elite master',
  'Обслуживайте эксклюзивных клиентов на 3★ без паник': 'Serve exotic clients with 3★ and no panic',
  'Дружная команда': 'Team spirit',
  'Растите и обучайте персонал: уровень помощницы Тани и нанятые мастера': 'Grow and train your staff: Tanya’s level and hired masters',
  'Ночная смена 24/7': '24/7 night shift',
  'Забирайте доход, накопленный в ваше отсутствие, по кнопке': 'Collect the income earned while you were away with a button',
  Игротека: 'Game corner',
  'Играйте в «Три в ряд», «Блоки» и «Пазл» в свободную минутку': 'Play Match-3, Blocks and Puzzle in your spare minute',
  'Рекордсмен уголка': 'Arcade record holder',
  'Бейте личные рекорды в мини-играх': 'Beat your personal bests in the mini-games',
  'Книга знакомств': 'Friends book',
  'Знакомьтесь с новыми клиентами салона': 'Meet new salon clients',
  'Пополняйте альбом пород — разные питомцы заглядывают в салон': 'Fill the breed album — different pets visit the salon',
  'Почётный гость': 'Guest of honour',
  'Обслуживайте VIP-клиентов — они приходят с пожеланиями и щедры': 'Serve VIP clients — they come with wishes and generous tips',
  'Повышайте уровень салона': 'Raise the salon level',
  'Делайте ремонт зон и обустраивайте зал мебелью': 'Renovate zones and furnish the hall',
  'После 9 уровня опыт копит ранги легенды — без сброса прогресса': 'After level 9 XP earns legend ranks — no progress reset',
  Золото: 'Gold',
  Серебро: 'Silver',
  Бронза: 'Bronze',
  'Не открыто': 'Locked',

  // --- развитие сети ---
  'Популярный салон': 'Popular salon',
  'Репутация салона 3.6 — клиенты идут чаще': 'Salon reputation 3.6 — clients come more often',
  'репутация {0} / {1}': 'reputation {0} / {1}',
  'Салон мечты': 'Dream salon',
  'Репутация салона 4.3 — щедрые чаевые и полный зал': 'Salon reputation 4.3 — generous tips and a full hall',
  'Ранг легенды 3 — опыт после 9 уровня открывает ранги': 'Legend rank 3 — XP after level 9 unlocks ranks',
  'ранг легенды {0} / {1}': 'legend rank {0} / {1}',
  'Второй район': 'Second district',
  'Городская сеть: ранг легенды 6, репутация 4.3 и 6 золотых достижений — задел на будущие филиалы':
    'City network: legend rank 6, reputation 4.3 and 6 gold achievements — groundwork for future branches',
  'ранг легенды {0} / {1} · золотых достижений {2} / {3}': 'legend rank {0} / {1} · gold achievements {2} / {3}',

  // --- ранги легенды ---
  'Легенда · ранг {0}': 'Legend · rank {0}',
  'Ранг легенды {0} · до следующего ранга: {1} опыта': 'Legend rank {0} · XP to next rank: {1}',

  // --- тосты и экстра-награды (SalonScene) ---
  'Достижение «{0}» — {1}! +{2} монет': 'Achievement “{0}” — {1}! +{2} coins',
  'Утешительный бонус за неделю {0}: +{1} монет и {2} бальзама': 'Weekly consolation bonus for week {0}: +{1} coins and {2} balm',
  'Утешительный бонус за неделю {0}: +{1} монет': 'Weekly consolation bonus for week {0}: +{1} coins',
  'Дополнительно · мини-игры': 'Bonus · mini-games',
  'Экстра-награда за мини-игры: +{0} монет!': 'Mini-game bonus reward: +{0} coins!',
  'Сыграйте результативных партий: {0} / {1} · награда {2} монет{3}': 'Scoring rounds played: {0} / {1} · reward {2} coins{3}',
  'Получить +{0}': 'Claim +{0}',
  'за неделю {0} — утешительный бонус: +{1} монет и {2} бальзама': 'week {0} consolation bonus: +{1} coins and {2} balm',
  'за неделю {0} — утешительный бонус: +{1} монет': 'week {0} consolation bonus: +{1} coins',
  'Дополнительно · мини-игры за неделю': 'Bonus · mini-games this week',
  'Результативных партий за неделю: {0} / {1} · награда {2} монет{3}': 'Scoring rounds this week: {0} / {1} · reward {2} coins{3}',

  // --- хаб «Рейтинги и достижения» ---
  'Рейтинги и достижения': 'Ratings & achievements',
  'Лидеры, достижения, гости и развитие сети — всё в одном месте': 'Leaders, achievements, guests and network growth — all in one place',
  Рейтинги: 'Ratings',
  Достижения: 'Achievements',
  'Развитие сети': 'Network growth',
  'Салоны района': 'District salons',
  'Игровой уголок и таблицы лидеров мини-игр': 'Game corner and mini-game leaderboards',
  'Таблицы лидеров откроются вместе с «Игровым уголком»: {0}': 'Leaderboards unlock together with the Game Corner: {0}',
  'Достижения и каталог гостей уже доступны на соседних вкладках': 'Achievements and the guest catalogue are already available on the other tabs',
  'Ранг легенды откроется на {0} уровне': 'Legend ranks unlock at level {0}',
  'Ваши рекорды': 'Your records',
  'Лучшая выручка за день': 'Best daily revenue',
  монет: 'coins',
  'Уровень салона': 'Salon level',
  'Открыто достижений': 'Achievements unlocked',
  'Соперники района — виртуальные: их очки детерминированы днём и уровнем, чтобы борьба была честной и интересной.':
    'District rivals are virtual: their scores are deterministic by day and level so the race stays fair and fun.',
  'Открыто: {0} из {1} достижений · ступеней: {2} из {3} · новые ступени начисляют монеты автоматически':
    'Unlocked: {0} of {1} achievements · tiers: {2} of {3} · new tiers grant coins automatically',
  Все: 'All',
  'Золото получено · {0} / {1}': 'Gold earned · {0} / {1}',
  'Прогресс: {0} / {1} · до ступени «{2}»: {3}': 'Progress: {0} / {1} · to “{2}”: {3}',
  'Книга знакомств: {0} клиентов · пород: {1} · новые знакомые приносят +15 монет и приближают достижения':
    'Friends book: {0} clients · breeds: {1} · new friends bring +15 coins and progress achievements',
  Эксклюзив: 'Exotic',
  'В книге знакомств': 'In the friends book',
  'Ещё не встречались': 'Not met yet',
  'порода: {0}': 'breed: {0}',
  'в альбоме': 'in the album',
  'ещё нет': 'not yet',
  'Ранги легенды · откроются на {0} уровне': 'Legend ranks · unlock at level {0}',
  'Опыт после 9 уровня копит ранги без потолка и сброса: бейдж в лидерах, чаще редкие гости. До следующего ранга: {0} опыта':
    'XP after level 9 earns ranks with no cap and no reset: a leaderboard badge and more rare guests. XP to next rank: {0}',
  'После 9 уровня опыт не пропадает: он копит ранги легенды — бейдж в лидерах, редкие гости и шаги к сети салонов.':
    'After level 9 XP is never wasted: it earns legend ranks — a leaderboard badge, rare guests and steps toward a salon network.',
  'Уровень {0} из {1}': 'Level {0} of {1}',
  'Прогресс сохраняется навсегда — без сброса салона и сотрудников': 'Progress is kept forever — no salon or staff reset',
  'Развитие сети салонов': 'Salon network growth',
  'этапы и пороги — прогресс считается по текущему салону': 'stages and thresholds — progress is based on your current salon',
  'Этап пройден': 'Stage complete',
  'Порог: {0}%': 'Threshold: {0}%',
  'Городская сеть готова к открытию второго района!': 'The city network is ready for the second district!',
  'Готовность к сети: {0}% · ранг легенды {1} / 6 · золотых {2} / 6 · репутация 4.3':
    'Network readiness: {0}% · legend rank {1} / 6 · gold {2} / 6 · reputation 4.3',
  'Второй район появится в будущем обновлении — прогресс копится уже сейчас':
    'The second district arrives in a future update — progress is accumulating now',

  // --- итог партии мини-игры ---
  '+{0} монет (в т.ч. бонус уровня +{1})': '+{0} coins (incl. level bonus +{1})',

  // --- v1.32 ---
  'Городская сеть: ранг легенды 6, репутация 4.3, 6 золотых достижений и фонд сети 3000 монет — задел на будущие филиалы': 'City network: legend rank 6, reputation 4.3, 6 gold achievements and a 3000-coin network fund — groundwork for future branches',
  'ранг {0} / {1} · золотых {2} / {3} · фонд {4} / {5}': 'rank {0} / {1} · gold {2} / {3} · fund {4} / {5}',
  'Фонд развития сети: {0} / {1} монет · взносы — из ваших монет, район откроется в будущем обновлении': 'Network growth fund: {0} / {1} coins · contributions come from your coins, the district opens in a future update',
  'Фонд сети собран!': 'Network fund complete!',
  'Внести {0} монет в фонд': 'Donate {0} coins to the fund',
  'Не хватает монет на взнос': 'Not enough coins for a donation',
};
