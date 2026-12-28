/**
 * Английские переводы: «Игровой уголок» и мини-игры («Три в ряд», «Блоки», «Пазл»).
 * Ключ — точный русский текст из кода; подстановки — {0}, {1}, … .
 */
export const EN_MINIGAMES: Record<string, string> = {
  // --- «Игровой уголок» и лапки ---
  'следующая через {0}': 'next in {0}',
  'запас полон': 'stock full',
  'Лапки: {0} из {1}': 'Paws: {0} of {1}',
  '+{0} лапки за рекламу ({1})': '+{0} paws for an ad ({1})',
  '+1 лапка за {0} монет': '+1 paw for {0} coins',
  'Следующая лапка через {0}': 'Next paw in {0}',
  'Запас лапок полон': 'Paw stock is full',
  'Смотреть рекламу: +{0} лапки ({1})': 'Watch an ad: +{0} paws ({1})',
  'Реклама на сегодня исчерпана': 'No ads left for today',
  'Купить за {0} монет': 'Buy for {0} coins',
  'Лапки закончились': 'Out of paws',
  'Каждая партия в мини-играх стоит 1 лапку.\nЛапки восстанавливаются сами — по одной каждые 8 минут.':
    'Each mini-game round costs 1 paw.\nPaws recharge on their own — one every 8 minutes.',
  'Смотреть рекламу: +{0} лапки': 'Watch an ad: +{0} paws',
  'Купить за 20 монет': 'Buy for 20 coins',
  'Не хватает монет на лапку': 'Not enough coins for a paw',
  'Поиграйте в свободную минутку — рекорды и монеты за результативные партии': 'Play in your free minute — high scores and coins for scoring games',
  'Оплачиваемых партий сегодня: {0} из {1} · сыграно партий: {2} · партия — 1 лапка': 'Paid rounds today: {0} of {1} · rounds played: {2} · one round — 1 paw',
  'Рекорд: пока нет': 'Best score: none yet',
  'Рекорд: {0} очков': 'Best score: {0} points',
  '+{0} монет за партию': '+{0} coins per round',
  '+1 лапка за рекламу': '+1 paw for an ad',
  '+1 лапка за монеты': '+1 paw for coins',
  'К играм': 'To games',
  'Ещё раз': 'Again',
  'Наберите {0} очков — и партия принесёт монеты': 'Score {0} points — and the round earns coins',
  'Награды на сегодня закончились — играйте в удовольствие!': 'No rewards left for today — play just for fun!',
  'Награда: +{0} монет за партию от {1} очков · сегодня ещё {2} из {3}': 'Reward: +{0} coins per round from {1} points · {2} of {3} left today',
  'Продолжить за рекламу': 'Continue for an ad',
  'Ещё раунд!': 'One more round!',
  'Подсказка · {0}': 'Hint · {0}',
  'Подсказка за рекламу': 'Hint for an ad',

  // --- общие подписи мини-игр ---
  Очки: 'Score',
  'Рекорд: 0': 'Best: 0',
  'Рекорд: {0}': 'Best: {0}',
  'Новый рекорд!': 'New best score!',
  'Рекорд побит!': 'New record!',
  'Партия завершена': 'Game over',
  Заново: 'Restart',
  Закончить: 'Finish',

  // --- «Три в ряд» ---
  'Цель раунда 1': 'Round 1 goal',
  'Осталось ходов': 'Moves left',
  'Раунд {0} пройден! Бонус +{1}': 'Round {0} cleared! Bonus +{1}',
  'Раунд {0} пройден!': 'Round {0} cleared!',
  'Ходов нет — перемешиваем!': 'No moves — shuffling!',
  'Цель раунда {0}': 'Round {0} goal',
  'Ходы закончились': 'Out of moves',
  'Очки: {0} · раунд: {1} · ходов: {2}{3}': 'Score: {0} · round: {1} · moves: {2}{3}',
  ' · рекорд!': ' · new record!',
  'Продолжить: +{0} ходов за рекламу': 'Continue: +{0} moves for an ad',
  'Ещё {0} ходов!': '{0} more moves!',

  // --- «Блоки» ---
  'Убрано линий и квадратов': 'Lines and squares cleared',
  Фигурки: 'Pieces',
  'Комбо ×{0}! +{1}': 'Combo ×{0}! +{1}',
  'Квадрат! +{0}': 'Square! +{0}',
  'Ряд! +{0}': 'Line! +{0}',
  'Фигурки не помещаются': 'No piece fits',
  'Очки: {0} · убрано линий: {1}{2}': 'Score: {0} · lines cleared: {1}{2}',

  // --- «Пазл» ---
  'Портрет: {0}': 'Portrait: {0}',
  любимец: 'pet',
  'Ходов: 0 · промахов: 0': 'Moves: 0 · misses: 0',
  'Рисуем портрет…': 'Painting the portrait…',
  'Сначала выберите кусочек!': 'Pick a piece first!',
  'Портрет собран! +{0}': 'Portrait complete! +{0}',
  'Мимо!': 'Miss!',
  'Портрет: {0} · собрано: {1}': 'Portrait: {0} · completed: {1}',
  'Ходов: {0} · промахов: {1} · {2}:{3}': 'Moves: {0} · misses: {1} · {2}:{3}',
  'Очки: {0} · портретов: {1}': 'Score: {0} · portraits: {1}',
};
