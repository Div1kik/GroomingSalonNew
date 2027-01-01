/**
 * Английский словарь интерфейса (v1.23).
 *
 * Ключ — точный русский текст из кода (он же подставляется в русской версии).
 * Подстановки — {0}, {1}, … в порядке параметров вызова i18n('…', [a, b]).
 * Словарь собран из частей: базовые экраны, данные, салон, мини-игры.
 */
import { EN_CORE } from './en-core';
import { EN_DATA } from './en-data';
import { EN_SALON } from './en-salon';
import { EN_MINIGAMES } from './en-minigames';
import { EN_HUB } from './en-hub';

export const EN: Record<string, string> = {
  ...EN_CORE,
  ...EN_DATA,
  ...EN_SALON,
  ...EN_MINIGAMES,
  ...EN_HUB,
};
