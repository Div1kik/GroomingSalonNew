/**
 * Наполнение сообщества ВКонтакте «Лапки и бантики» (https://vk.com/club243880222)
 * через VK API: описание и сайт сообщества, обложка, посты с картинками, закрепление первого поста.
 *
 * Ключ доступа сообщества (права: Стена, Фотографии, Управление сообществом) берётся из
 *   1) переменной окружения VK_TOKEN или VK_TOKEN_FILE,
 *   2) файла `D:\Easy Dopamine Games\КЛЮЧИ АПК\GroomingSalonNew\vk-token.txt`,
 *   3) файла `vk-community/vk-token.txt` (не коммитить).
 * Повторный запуск безопасен: выполненные действия записываются в `.posted.json`, и повторно не постятся.
 *
 * Запуск:
 *   node vk-community/post-to-vk.mjs --dry           # показать план, ничего не отправлять
 *   node vk-community/post-to-vk.mjs                 # всё: описание + обложка + посты
 *   node vk-community/post-to-vk.mjs --only-about    # только описание/сайт
 *   node vk-community/post-to-vk.mjs --only-cover    # только обложка
 *   node vk-community/post-to-vk.mjs --only-posts    # только посты
 *   node vk-community/post-to-vk.mjs --post welcome  # один пост по id
 * Что нужно сделать вручную в интерфейсе ВК (ключ сообщества этого не позволяет): закрепить первый пост
 * (wall.pin → ошибка 27), загрузить аватар (assets/avatar.png) и вписать статус (community.json → status).
 * Описание/сайт/название (groups.edit), обложка и посты с фото (wall.post через фото-сервер сообщений) работают.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API = 'https://api.vk.com/method/';
const V = '5.199';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const only = (name) => args.includes('--only-' + name);
const anyOnly = only('about') || only('cover') || only('posts');
const singlePost = args.includes('--post') ? args[args.indexOf('--post') + 1] : null;

const community = JSON.parse(fs.readFileSync(path.join(__dirname, 'community.json'), 'utf8'));
const posts = JSON.parse(fs.readFileSync(path.join(__dirname, 'posts.json'), 'utf8'));
const GROUP = community.group_id;
const STATE_PATH = path.join(__dirname, '.posted.json');
const state = fs.existsSync(STATE_PATH) ? JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')) : { about: false, cover: false, posts: {} };
const saveState = () => fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));

function findToken() {
  if (process.env.VK_TOKEN) return process.env.VK_TOKEN.trim();
  const files = [
    process.env.VK_TOKEN_FILE,
    'D:/Easy Dopamine Games/КЛЮЧИ АПК/GroomingSalonNew/vk-token.txt',
    path.join(__dirname, 'vk-token.txt'),
  ].filter(Boolean);
  for (const f of files) {
    if (fs.existsSync(f)) {
      const t = fs.readFileSync(f, 'utf8').trim();
      if (t) return t;
    }
  }
  return '';
}

const token = findToken();

async function api(method, params = {}, opts = {}) {
  if (opts.get) {
    const q = new URLSearchParams({ ...params, access_token: token, v: V });
    const res = await fetch(`${API}${method}?${q}`);
    const j = await res.json();
    if (j.error) throw new Error(`${method}: ${j.error.error_code} ${j.error.error_msg} ${JSON.stringify(j.error.request_params ?? '')}`);
    return j.response;
  }
  const body = new URLSearchParams({ ...params, access_token: token, v: V });
  const res = await fetch(`${API}${method}`, { method: 'POST', body });
  const j = await res.json();
  if (j.error) throw new Error(`${method}: ${j.error.error_code} ${j.error.error_msg} ${JSON.stringify(j.error.request_params ?? '')}`);
  return j.response;
}

async function uploadFile(uploadUrl, filePath, field = 'file') {
  const buf = fs.readFileSync(filePath);
  for (let attempt = 1; attempt <= 3; attempt++) {
    const fd = new FormData();
    fd.append(field, new Blob([buf], { type: 'image/png' }), path.basename(filePath));
    const res = await fetch(uploadUrl, { method: 'POST', body: fd });
    const text = await res.text();
    let j;
    try {
      j = JSON.parse(text);
    } catch {
      j = { raw: text.slice(0, 200) };
    }
    if (j.error || !j.photo) {
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }
      throw new Error(`upload (${path.basename(filePath)}): ${JSON.stringify(j)}`);
    }
    return j;
  }
}

async function doAbout() {
  if (state.about && !args.includes('--force')) {
    console.log('— описание и сайт уже обновлены, пропускаем');
    return;
  }
  console.log('→ Описание и сайт сообщества');
  if (dry) {
    console.log('  (dry) группы:', GROUP, '| сайт:', community.website, '| описание:', community.description.split('\n')[0] + '…');
    return;
  }
  const res = await api('groups.edit', {
    group_id: GROUP,
    title: community.title,
    description: community.description,
    website: community.website,
  });
  console.log('  готово:', JSON.stringify(res));
  state.about = true;
  saveState();
}

async function doCover() {
  if (state.cover && !args.includes('--force')) {
    console.log('— обложка уже загружена, пропускаем');
    return;
  }
  console.log('→ Обложка сообщества:', community.cover);
  if (dry) {
    console.log('  (dry) crop:', JSON.stringify(community.cover_crop));
    return;
  }
  const c = community.cover_crop;
  const srv = await api('photos.getOwnerCoverPhotoUploadServer', {
    group_id: GROUP,
    crop_x: c.x,
    crop_y: c.y,
    crop_x2: c.x2,
    crop_y2: c.y2,
  });
  const up = await uploadFile(srv.upload_url, path.join(__dirname, community.cover), 'file');
  const res = await api('photos.saveOwnerCoverPhoto', { hash: up.hash, photo: up.photo });
  console.log('  готово:', JSON.stringify(res).slice(0, 200));
  state.cover = true;
  saveState();
}

async function uploadPhotoForPost(filePath) {
  // Ключ сообщества не может звать photos.getWallUploadServer (ошибка 27, «method is unavailable with group auth»),
  // поэтому фото загружаем через сервер фото для сообщений — оно сохраняется в альбоме сообщества (owner_id = -group)
  // и подходит как вложение к записи на стене.
  const srv = await api('photos.getMessagesUploadServer', { group_id: GROUP });
  const up = await uploadFile(srv.upload_url, filePath, 'photo');
  const saved = await api('photos.saveMessagesPhoto', { photo: up.photo, server: up.server, hash: up.hash });
  const ph = Array.isArray(saved) ? saved[0] : saved;
  return `photo${ph.owner_id}_${ph.id}`;
}

async function doPost(post) {
  if (state.posts[post.id]) {
    console.log(`— пост «${post.id}» уже опубликован (${state.posts[post.id]}), пропускаем`);
    return;
  }
  console.log(`→ Пост «${post.id}»:`, post.text.split('\n')[0]);
  if (dry) {
    console.log(`  (dry) картинки: ${(post.images || []).join(', ') || 'нет'}${post.pin ? ' | закрепить' : ''}`);
    return;
  }
  const attachments = [];
  for (const img of post.images || []) {
    const att = await uploadPhotoForPost(path.join(__dirname, 'assets', img));
    attachments.push(att);
  }
  const res = await api('wall.post', {
    owner_id: -GROUP,
    from_group: 1,
    message: post.text,
    attachments: attachments.join(','),
  });
  console.log(`  опубликовано: post_id=${res.post_id}`);
  state.posts[post.id] = res.post_id;
  saveState();
  if (post.pin) {
    try {
      await api('wall.pin', { owner_id: -GROUP, post_id: res.post_id });
      console.log('  закреплено ✓');
    } catch (e) {
      console.warn('  не удалось закрепить (закрепите вручную):', e.message);
    }
  }
  // пауза, чтобы не упираться в лимиты VK API (3 запроса/сек)
  await new Promise((r) => setTimeout(r, 1100));
}

async function main() {
  if (!dry && !token) {
    console.error('Не найден ключ доступа сообщества VK. Положите его в\n  D:\\Easy Dopamine Games\\КЛЮЧИ АПК\\GroomingSalonNew\\vk-token.txt\nили задайте VK_TOKEN. План без отправки: --dry');
    process.exit(2);
  }
  if (!dry) {
    const who = await api('groups.getById', { group_id: GROUP }, { get: true });
    const g = Array.isArray(who.groups) ? who.groups[0] : who[0] ?? who.groups?.[0];
    console.log('Сообщество:', g?.name, '| id:', g?.id ?? GROUP);
  }
  const doAll = !anyOnly && !singlePost;
  if (doAll || only('about')) await doAbout();
  if (doAll || only('cover')) await doCover();
  if (doAll || only('posts') || singlePost) {
    for (const p of posts) {
      if (singlePost && p.id !== singlePost) continue;
      await doPost(p);
    }
  }
  console.log('Готово.');
}

main().catch((e) => {
  console.error('Ошибка:', e.message);
  process.exit(1);
});
