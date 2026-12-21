/* ============================================================
   CREAL 2.0 — клиентское приложение (Tegcompany)
   Вертикальная лента, комментарии, подписки, уведомления,
   поиск, загрузка, профили. RU/EN.
   ============================================================ */
(() => {
'use strict';

const BOOT = window.CREAL_BOOT || {};
const ME = BOOT.user || null;
if (!ME) return;
const CSRF = (document.querySelector('meta[name="csrf-token"]') || {}).content || '';
const IS_PROFILE = BOOT.page === 'profile';

/* ---------------- i18n ---------------- */
const I18N = {
  ru: {
    feed: 'Лента', discover: 'Интересное', posts: 'Посты', saved: 'Сохранённые', search: 'Поиск',
    notifications: 'Уведомления', profile: 'Профиль', create: 'Создать', search_ph: 'Поиск людей, хэштегов, постов…',
    logout: 'Выйти', foryou: 'Для вас', following: 'Подписки', follow: 'Подписаться', following_btn: 'Вы подписаны',
    comments: 'Комментарии', share: 'Поделиться', save: 'Сохранить', delete: 'Удалить', edit: 'Редактировать',
    views: 'просмотров', sound_hint: 'Включить звук', more: 'ещё', hide: 'свернуть',
    empty_feed_title: 'Пока нет видео', empty_feed_sub: 'Станьте первым — опубликуйте свой Creal!',
    empty_following_title: 'Здесь пусто', empty_following_sub: 'Подпишитесь на авторов, чтобы видеть их видео в этой ленте.',
    find_creators: 'Найти авторов', upload_first: 'Загрузить видео', refresh_feed: 'Обновить ленту',
    end_title: 'Вы посмотрели всё!', end_sub: 'Вы в курсе всех событий. Загляните позже или снимите свой Creal.',
    link_copied: 'Ссылка скопирована!', text_copied: 'Текст поста скопирован!',
    saved_add: 'Добавлено в сохранённые', saved_remove: 'Удалено из сохранённых',
    creal_deleted: 'Creal удалён.', post_deleted: 'Пост удалён.', comment_deleted: 'Комментарий удалён.',
    follow_toast: 'Подписка оформлена!', unfollow_toast: 'Вы отписались.',
    error_network: 'Ошибка сети. Попробуйте ещё раз.', feed_error: 'Не удалось загрузить ленту', feed_error_hint: 'Проверьте подключение или попробуйте позже.', retry: 'Повторить', video_missing: 'Видео недоступно',
    section_error: 'Не удалось загрузить данные.', comments_title: 'Комментарии', no_comments: 'Пока нет комментариев. Будьте первым!',
    comment_ph: 'Добавить комментарий…', send: 'Отправить',
    upload_title: 'Новый Creal', drop_hint: 'Перетащите видео сюда или нажмите', drop_formats: 'MP4, MOV, WEBM · до 50 МБ и 3 минут · вертикальное 9:16 — идеально',
    change_video: 'Заменить видео', desc_ph: 'Опишите ваш Creal… Добавьте #хэштеги, чтобы попасть в тренды',
    sound_ph: 'Название звука (необязательно)', desc_label: 'Описание видео', sound_label: 'Название звука', publish: 'Опубликовать', uploading: 'Публикация…',
    upload_rate: 'Слишком много попыток загрузки.', upload_server_busy: 'Сервер обрабатывает другие видео.', retry_seconds: 'Повторите через', seconds_unit: 'сек.',
    too_big: 'Файл слишком большой. Выберите видео меньше 50 МБ.', bad_format: 'Неверный формат. Выберите MP4, MOV или WEBM.', empty_video: 'Файл пуст. Выберите другое видео.', upload_busy: 'Дождитесь завершения публикации.', upload_failed: 'Не удалось опубликовать видео. Попробуйте ещё раз.', upload_progress: 'Загрузка', upload_processing: 'Видео отправлено, ожидаем ответ сервера…', previous_file: 'Предыдущее видео осталось выбранным.',
    tags_suggest: 'Популярные хэштеги:', published: 'Creal опубликован!',
    posts_title: 'Лента постов', composer_title_ph: 'Заголовок публикации', composer_content_ph: 'Что нового? Поделитесь мыслями…',
    publish_post: 'Опубликовать', save_post: 'Сохранить', cancel: 'Отмена', empty_posts: 'Пока нет постов. Будьте первым!',
    confirm_delete_post: 'Удалить этот пост?', confirm_delete_creal: 'Удалить этот Creal? Действие необратимо.',
    post_updated: 'Пост обновлён.', copy_link: 'Копировать ссылку',
    discover_title: 'Интересное', trends: 'Тренды', creators: 'Авторы', all_tags: 'Все',
    empty_tag: 'По этому хэштегу пока нет видео.', followers_label: 'подписчиков',
    saved_title: 'Сохранённые', empty_saved_title: 'Нет сохранённых видео', empty_saved_sub: 'Нажимайте на закладку в ленте, чтобы вернуться к видео позже.',
    creals_tab: 'Creals', posts_tab: 'Посты', saved_tab: 'Сохранённые', liked_tab: 'Понравившиеся',
    followers: 'Подписчики', following_stat: 'Подписки', likes_stat: 'Лайки', creals_stat: 'Creals',
    edit_profile: 'Редактировать профиль', display_name: 'Отображаемое имя', bio_ph: 'Расскажите о себе…',
    language: 'Язык интерфейса', save_changes: 'Сохранить', profile_updated: 'Профиль обновлён!',
    connections_followers: 'Подписчики', connections_following: 'Подписки', no_users: 'Пока никого нет.',
    empty_profile_creals: 'Автор ещё не опубликовал видео.', empty_profile_posts: 'У автора пока нет постов.',
    notif_title: 'Уведомления', mark_read: 'Прочитать все', no_notifs: 'Уведомлений пока нет. Активность появится здесь!',
    notif_like_creal: 'оценил(а) ваш Creal', notif_like_post: 'понравился ваш пост', notif_comment: 'прокомментировал(а):',
    notif_follow: 'подписался(ась) на вас', now: 'только что',
    recent: 'Недавние', clear: 'Очистить', users_group: 'Люди', tags_group: 'Хэштеги', posts_group: 'Посты',
    nothing_found: 'Ничего не найдено.', search_hint: 'Введите запрос: имя автора, #хэштег или слова из поста',
    shortcuts_title: 'Горячие клавиши', key_nav: 'Листать ленту', key_play: 'Пауза / воспроизведение',
    key_mute: 'Звук вкл/выкл', key_like: 'Лайк', key_comments: 'Комментарии', key_search: 'Поиск', key_close: 'Закрыть окно',
    close: 'Закрыть', confirm: 'Подтвердить', avatar_hint: 'Загрузить аватар (до 8 МБ; для анимации используется первый кадр)', avatar_updated: 'Аватар обновлён!',
    km: 'тыс', mm: 'млн', double_tap_hint: 'Двойной тап — лайк ❤',
  },
  en: {
    feed: 'Feed', discover: 'Discover', posts: 'Posts', saved: 'Saved', search: 'Search',
    notifications: 'Notifications', profile: 'Profile', create: 'Create', search_ph: 'Search people, hashtags, posts…',
    logout: 'Log out', foryou: 'For You', following: 'Following', follow: 'Follow', following_btn: 'Following',
    comments: 'Comments', share: 'Share', save: 'Save', delete: 'Delete', edit: 'Edit',
    views: 'views', sound_hint: 'Tap for sound', more: 'more', hide: 'less',
    empty_feed_title: 'No videos yet', empty_feed_sub: 'Be the first — publish your Creal!',
    empty_following_title: 'Nothing here yet', empty_following_sub: 'Follow creators to see their videos in this feed.',
    find_creators: 'Find creators', upload_first: 'Upload video', refresh_feed: 'Refresh feed',
    end_title: "You're all caught up!", end_sub: 'You have seen everything. Come back later or post your own Creal.',
    link_copied: 'Link copied!', text_copied: 'Post text copied!',
    saved_add: 'Added to Saved', saved_remove: 'Removed from Saved',
    creal_deleted: 'Creal deleted.', post_deleted: 'Post deleted.', comment_deleted: 'Comment deleted.',
    follow_toast: 'Following!', unfollow_toast: 'Unfollowed.',
    error_network: 'Network error. Try again.', feed_error: 'Could not load the feed', feed_error_hint: 'Check your connection or try again later.', retry: 'Try again', video_missing: 'Video unavailable',
    section_error: 'Could not load this content.', comments_title: 'Comments', no_comments: 'No comments yet. Be the first!',
    comment_ph: 'Add a comment…', send: 'Send',
    upload_title: 'New Creal', drop_hint: 'Drag a video here or click', drop_formats: 'MP4, MOV, WEBM · up to 50 MB and 3 minutes · vertical 9:16 is perfect',
    change_video: 'Replace video', desc_ph: 'Describe your Creal… Add #hashtags to trend',
    sound_ph: 'Sound name (optional)', desc_label: 'Video description', sound_label: 'Sound name', publish: 'Publish', uploading: 'Publishing…',
    upload_rate: 'Too many upload attempts.', upload_server_busy: 'The server is processing other videos.', retry_seconds: 'Try again in', seconds_unit: 'sec.',
    too_big: 'File is too large. Choose a video smaller than 50 MB.', bad_format: 'Invalid format. Choose an MP4, MOV or WEBM file.', empty_video: 'The file is empty. Choose another video.', upload_busy: 'Please wait until publishing finishes.', upload_failed: 'Could not publish the video. Try again.', upload_progress: 'Uploading', upload_processing: 'Video sent, waiting for the server…', previous_file: 'The previous video is still selected.',
    tags_suggest: 'Trending hashtags:', published: 'Creal published!',
    posts_title: 'Posts feed', composer_title_ph: 'Post title', composer_content_ph: "What's new? Share your thoughts…",
    publish_post: 'Publish', save_post: 'Save', cancel: 'Cancel', empty_posts: 'No posts yet. Be the first!',
    confirm_delete_post: 'Delete this post?', confirm_delete_creal: 'Delete this Creal? This cannot be undone.',
    post_updated: 'Post updated.', copy_link: 'Copy link',
    discover_title: 'Discover', trends: 'Trending', creators: 'Creators', all_tags: 'All',
    empty_tag: 'No videos for this hashtag yet.', followers_label: 'followers',
    saved_title: 'Saved', empty_saved_title: 'No saved videos', empty_saved_sub: 'Tap the bookmark in the feed to come back to videos later.',
    creals_tab: 'Creals', posts_tab: 'Posts', saved_tab: 'Saved', liked_tab: 'Liked',
    followers: 'Followers', following_stat: 'Following', likes_stat: 'Likes', creals_stat: 'Creals',
    edit_profile: 'Edit profile', display_name: 'Display name', bio_ph: 'Tell about yourself…',
    language: 'Interface language', save_changes: 'Save', profile_updated: 'Profile updated!',
    connections_followers: 'Followers', connections_following: 'Following', no_users: 'No one here yet.',
    empty_profile_creals: "This creator hasn't posted videos yet.", empty_profile_posts: 'No posts yet.',
    notif_title: 'Notifications', mark_read: 'Mark all read', no_notifs: 'No notifications yet. Activity will appear here!',
    notif_like_creal: 'liked your Creal', notif_like_post: 'liked your post', notif_comment: 'commented:',
    notif_follow: 'started following you', now: 'just now',
    recent: 'Recent', clear: 'Clear', users_group: 'People', tags_group: 'Hashtags', posts_group: 'Posts',
    nothing_found: 'Nothing found.', search_hint: 'Type a creator name, #hashtag or words from a post',
    shortcuts_title: 'Keyboard shortcuts', key_nav: 'Navigate feed', key_play: 'Pause / play',
    key_mute: 'Mute / unmute', key_like: 'Like', key_comments: 'Comments', key_search: 'Search', key_close: 'Close',
    close: 'Close', confirm: 'Confirm', avatar_hint: 'Upload an avatar (up to 8 MB; animations use the first frame)', avatar_updated: 'Avatar updated!',
    km: 'K', mm: 'M', double_tap_hint: 'Double tap to like ❤',
  }
};
let LANG = ME.language === 'en' ? 'en' : 'ru';
const t = k => (I18N[LANG] && I18N[LANG][k]) || I18N.ru[k] || k;
function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-label]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
}

/* ---------------- Утилиты ---------------- */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function fmtCount(n) {
  n = Number(n) || 0;
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + ' ' + t('mm');
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + ' ' + t('km');
  return String(n);
}
function timeAgo(iso) {
  const d = new Date(iso); const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 45) return t('now');
  if (s < 3600) return Math.floor(s / 60) + (LANG === 'ru' ? ' мин' : 'm');
  if (s < 86400) return Math.floor(s / 3600) + (LANG === 'ru' ? ' ч' : 'h');
  if (s < 604800) return Math.floor(s / 86400) + (LANG === 'ru' ? ' д' : 'd');
  return d.toLocaleDateString(LANG === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'short' });
}
function linkifyDesc(text) {
  return esc(text).replace(/#([\wа-яА-ЯёЁ]{1,30})/gi, '<span class="hashtag" data-tag="$1">#$1</span>').replace(/\n/g, '<br>');
}
function verifiedBadge(u) { return u.verified ? '<i class="fas fa-circle-check verified-badge" title="Verified"></i>' : ''; }

function showToast(message, type = 'success') {
  const container = $('#toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'info' ? 'fa-circle-info' : 'fa-exclamation-circle'}"></i><span>${esc(message)}</span>`;
  container.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(110%)'; setTimeout(() => el.remove(), 450); }, 3800);
}

async function api(path, { method = 'GET', body = null, form = null, silent = false } = {}) {
  const headers = { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': CSRF };
  let payload = null;
  if (form) payload = form;
  else if (body !== null) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let resp;
  try { resp = await fetch(path, { method, headers, body: payload }); }
  catch (e) { if (!silent) showToast(t('error_network'), 'error'); throw e; }
  if (resp.status === 401) { window.location.href = '/login'; throw new Error('auth'); }
  let data = {};
  try { data = await resp.json(); } catch (e) { /* empty */ }
  return data;
}

/* ---------------- Состояние ---------------- */
const state = {
  view: 'feed',
  feedTab: 'foryou',
  feeds: {},
  muted: localStorage.getItem('creal_muted') !== '0',
  hintDismissed: localStorage.getItem('creal_hint') === '1',
  comments: null,
  discover: { loaded: false, tag: null, data: null },
  posts: { offset: 0, hasMore: true, loading: false, loaded: false, editId: null },
  savedLoaded: false,
  unread: BOOT.unread || 0,
  uploadFile: null,
  uploadPreviewUrl: null,
  uploadReturnFocus: null,
  uploading: false,
};
function feedState(tab) {
  if (!state.feeds[tab]) state.feeds[tab] = { offset: 0, hasMore: true, loading: false, items: [] };
  return state.feeds[tab];
}

/* ---------------- Навигация / виды ---------------- */
function showView(name, { push = true } = {}) {
  state.view = name;
  $$('.view').forEach(v => v.classList.remove('active'));
  const el = $('#view-' + name);
  if (el) el.classList.add('active');
  $$('.side-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  $$('#bottomnav .bn-item[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  const tabs = $('.feed-tabs');
  if (tabs) tabs.style.display = name === 'feed' ? 'flex' : 'none';
  const mainScroll = $('#feedScroll');
  if (name !== 'feed' && mainScroll && mainScroll._active) pauseSlide(mainScroll._active);
  if (name === 'feed' && mainScroll && mainScroll._active) playSlide(mainScroll._active);
  if (name === 'discover') loadDiscover();
  if (name === 'posts' && !state.posts.loaded) loadPosts(true);
  if (name === 'saved' && !state.savedLoaded) loadSaved();
  if (push && !IS_PROFILE) {
    const url = name === 'discover' && state.discover.tag ? '/tag/' + state.discover.tag : '/';
    history.replaceState(null, '', url);
  }
  window.scrollTo({ top: 0 });
}

/* ---------------- Лента: создание слайда ---------------- */
function createSlide(item, { modal = false } = {}) {
  const slide = document.createElement('section');
  slide.className = 'slide';
  slide.dataset.id = item.id;
  slide._item = item;
  const a = item.author;
  const longDesc = (item.description || '').length > 110;
  const soundName = item.sound_title || (LANG === 'ru' ? `Оригинальный звук — ${a.display_name}` : `Original sound — ${a.display_name}`);
  const showHint = !state.hintDismissed && state.muted && !modal;
  slide.innerHTML = `
    <div class="video-card ${item.video_missing ? 'missing' : ''}">
      <video class="slide-bg" muted playsinline loop preload="metadata" src="${esc(item.video_url)}"></video>
      <video class="slide-video" playsinline loop preload="metadata" src="${esc(item.video_url)}"></video>
      <div class="video-fallback" role="status"><i class="fas fa-film"></i><p>${t('video_missing')}</p><button type="button" class="btn btn-ghost" data-act="retry-video">${t('retry')}</button></div>
      <div class="tap-feedback"><i class="fas fa-play"></i></div>
      <div class="pause-indicator"><i class="fas fa-play"></i></div>
      <div class="burst-layer"></div>
      <button class="mute-btn" data-act="mute" title="${t('key_mute')}"><i class="fas ${state.muted ? 'fa-volume-xmark' : 'fa-volume-high'}"></i></button>
      ${showHint ? `<button class="sound-hint" data-act="unmute"><i class="fas fa-volume-xmark"></i> ${t('sound_hint')}</button>` : ''}
      <div class="slide-info">
        <div class="si-author">
          <a href="/user/${esc(a.username)}">@${esc(a.username)}</a>${verifiedBadge(a)}
          ${a.is_self ? '' : `<button class="si-follow ${a.is_following ? 'following' : ''}" data-follow="${esc(a.username)}">${a.is_following ? t('following_btn') : t('follow')}</button>`}
        </div>
        ${item.description ? `<div class="si-desc" data-act="desc">${linkifyDesc(item.description)}</div>` : ''}
        ${longDesc ? `<span class="si-more" data-act="desc-more">${t('more')}</span>` : ''}
        <div class="si-sound">
          <img class="si-disc" src="/static/logo.png" alt="">
          <div class="marquee"><span>${esc(soundName)} · ${esc(soundName)}</span></div>
        </div>
        <div class="si-views"><i class="fas fa-play"></i> <span data-views>${fmtCount(item.views)}</span> ${t('views')} · <span>${timeAgo(item.timestamp)}</span></div>
      </div>
      <div class="progress"><div class="progress-track"><div class="progress-fill"></div></div></div>
    </div>
    <div class="rail">
      <div class="rail-avatar">
        <a href="/user/${esc(a.username)}"><img src="${esc(a.avatar_url)}" alt="${esc(a.display_name)}"></a>
        ${a.is_self ? '' : `<button class="rail-follow ${a.is_following ? 'following' : ''}" data-follow="${esc(a.username)}"><i class="fas ${a.is_following ? 'fa-check' : 'fa-plus'}"></i></button>`}
      </div>
      <button class="rail-btn ${item.is_liked ? 'liked' : ''}" data-act="like">
        <span class="rb-circle"><i class="fas fa-heart"></i></span><span class="rb-count" data-like-count>${fmtCount(item.likes_count)}</span>
      </button>
      <button class="rail-btn" data-act="comments" data-opens-panel>
        <span class="rb-circle"><i class="fas fa-comment-dots"></i></span><span class="rb-count" data-cc="creal:${item.id}">${fmtCount(item.comments_count)}</span>
      </button>
      <button class="rail-btn ${item.is_saved ? 'saved' : ''}" data-act="bookmark">
        <span class="rb-circle"><i class="fas fa-bookmark"></i></span><span class="rb-count">${t('save')}</span>
      </button>
      <button class="rail-btn" data-act="share">
        <span class="rb-circle"><i class="fas fa-share"></i></span><span class="rb-count">${t('share')}</span>
      </button>
      ${item.is_owner ? `<button class="rail-btn" data-act="delete"><span class="rb-circle"><i class="fas fa-trash-alt"></i></span><span class="rb-count">${t('delete')}</span></button>` : ''}
    </div>`;

  const card = slide.querySelector('.video-card');
  const video = slide.querySelector('.slide-video');
  const bg = slide.querySelector('.slide-bg');
  video.muted = state.muted;
  bg.addEventListener('loadeddata', () => { try { bg.currentTime = 0.2; } catch (e) {} }, { once: true });
  video.addEventListener('error', () => card.classList.add('missing'));
  video.addEventListener('loadeddata', () => card.classList.remove('missing'));
  video.addEventListener('timeupdate', () => {
    if (video.duration) slide.querySelector('.progress-fill').style.width = (video.currentTime / video.duration * 100) + '%';
  });

  // прогресс + перемотка
  const progress = slide.querySelector('.progress');
  const seek = ev => {
    const r = progress.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
    if (video.duration) { video.currentTime = ratio * video.duration; slide.querySelector('.progress-fill').style.width = ratio * 100 + '%'; }
  };
  progress.addEventListener('pointerdown', ev => {
    ev.stopPropagation(); progress.classList.add('seeking'); progress.setPointerCapture(ev.pointerId); seek(ev);
  });
  progress.addEventListener('pointermove', ev => { if (progress.classList.contains('seeking')) seek(ev); });
  progress.addEventListener('pointerup', () => progress.classList.remove('seeking'));

  // одинарный тап — пауза, двойной — лайк
  let tapTimer = null, lastTap = 0;
  video.addEventListener('click', ev => {
    const now = Date.now();
    if (now - lastTap < 300) {
      clearTimeout(tapTimer); tapTimer = null; lastTap = 0;
      const r = card.getBoundingClientRect();
      doLike(slide, { x: ev.clientX - r.left, y: ev.clientY - r.top, force: true });
    } else {
      lastTap = now;
      tapTimer = setTimeout(() => { togglePlay(slide); tapTimer = null; }, 290);
    }
  });

  // действия
  slide.addEventListener('click', ev => {
    const btn = ev.target.closest('[data-act]');
    if (!btn || !slide.contains(btn)) return;
    const act = btn.dataset.act;
    if (act === 'retry-video') {
      video.load();
      bg.load();
      if (slide.parentElement && slide.parentElement._active === slide) playSlide(slide);
    }
    else if (act === 'like') doLike(slide);
    else if (act === 'comments') openComments('creal', item.id);
    else if (act === 'bookmark') doBookmark(slide);
    else if (act === 'share') doShare(item);
    else if (act === 'mute') toggleMute();
    else if (act === 'unmute') { if (state.muted) toggleMute(); dismissHint(); }
    else if (act === 'delete') doDeleteCreal(slide);
    else if (act === 'desc' || act === 'desc-more') {
      const d = slide.querySelector('.si-desc');
      if (d) {
        d.classList.toggle('expanded');
        const more = slide.querySelector('.si-more');
        if (more) more.textContent = d.classList.contains('expanded') ? t('hide') : t('more');
      }
    }
  });
  slide._video = video; slide._bg = bg; slide._card = card; slide._modal = modal;
  return slide;
}

function playSlide(slide) {
  if (!slide || !slide._video) return;
  const v = slide._video;
  v.muted = state.muted;
  const p = v.play();
  if (p) p.catch(() => {
    if (!state.muted) { state.muted = true; localStorage.setItem('creal_muted', '1'); syncMuteUI(); v.muted = true; v.play().catch(() => {}); }
  });
  slide._card.classList.remove('paused');
  if (slide._bg) { try { slide._bg.currentTime = Math.min(v.currentTime || 0.2, 0.9); } catch (e) {} }
}
function pauseSlide(slide) {
  if (!slide || !slide._video) return;
  slide._video.pause();
}
function togglePlay(slide) {
  const v = slide._video; if (!v) return;
  const fb = slide.querySelector('.tap-feedback');
  if (v.paused) { playSlide(slide); fb.innerHTML = '<i class="fas fa-play"></i>'; }
  else { v.pause(); slide._card.classList.add('paused'); fb.innerHTML = '<i class="fas fa-pause"></i>'; }
  fb.classList.add('show');
  setTimeout(() => fb.classList.remove('show'), 450);
}
function dismissHint() {
  state.hintDismissed = true; localStorage.setItem('creal_hint', '1');
  $$('.sound-hint').forEach(el => el.remove());
}
function toggleMute() {
  state.muted = !state.muted;
  localStorage.setItem('creal_muted', state.muted ? '1' : '0');
  if (!state.muted) dismissHint();
  syncMuteUI();
}
function syncMuteUI() {
  $$('.slide-video').forEach(v => { v.muted = state.muted; });
  $$('.mute-btn i').forEach(i => { i.className = 'fas ' + (state.muted ? 'fa-volume-xmark' : 'fa-volume-high'); });
}

/* ---------------- Лента: активация и загрузка ---------------- */
function attachFeedObserver(container, { modal = false } = {}) {
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      const slide = entry.target;
      if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
        if (container._active && container._active !== slide) { pauseSlide(container._active); clearTimeout(container._viewTimer); }
        container._active = slide;
        if (!modal && state.view === 'feed') playSlide(slide);
        if (modal) playSlide(slide);
        clearTimeout(container._viewTimer);
        const id = slide.dataset.id;
        container._viewTimer = setTimeout(async () => {
          if (container._active !== slide) return;
          const d = await api(`/api/creal/${id}/view`, { method: 'POST' });
          if (d.success) {
            slide._item.views = d.views;
            const el = slide.querySelector('[data-views]');
            if (el) el.textContent = fmtCount(d.views);
          }
        }, 1300);
        if (!modal) history.replaceState(null, '', '/c/' + id);
        // предзагрузка следующего
        const next = slide.nextElementSibling;
        if (next && next._video && next._video.preload !== 'auto') next._video.preload = 'auto';
      } else if (container._active === slide && !entry.isIntersecting) {
        pauseSlide(slide);
      }
    });
  }, { root: container, threshold: [0, 0.6, 1] });
  container._io = io;
  return io;
}

async function loadFeed(tab, { reset = false, focus = 0 } = {}) {
  const fs = feedState(tab);
  const container = $('#feedScroll');
  if (!container || (!reset && (fs.loading || !fs.hasMore || fs.error))) return;
  const requestId = (container._feedRequest || 0) + 1;
  container._feedRequest = requestId;
  fs.requestId = requestId;
  fs.loading = true;
  fs.error = false;
  if (reset) {
    fs.offset = 0; fs.hasMore = true; fs.items = [];
    if (container._active) pauseSlide(container._active);
    if (container._io) container._io.disconnect();
    container.innerHTML = '<div class="slide skeleton-slide"><div class="skeleton-card"></div></div>';
    container._active = null;
    attachFeedObserver(container);
  }
  const params = new URLSearchParams({ tab, offset: fs.offset, limit: 8 });
  if (focus) params.set('focus', focus);
  let data;
  try {
    data = await api('/api/creals?' + params.toString(), { silent: true });
  } catch (e) {
    data = null;
  } finally {
    if (fs.requestId === requestId) fs.loading = false;
  }
  // A response from a previously selected tab must not replace the current feed.
  if (container._feedRequest !== requestId) return;
  if (!data || !data.success || !Array.isArray(data.items)) {
    fs.error = true;
    if (reset) container.innerHTML = '';
    const previousError = container.querySelector('.feed-error');
    if (previousError) previousError.remove();
    const error = document.createElement('div');
    error.className = 'feed-end feed-error';
    error.setAttribute('role', 'alert');
    error.innerHTML = `<i class="fas fa-circle-exclamation"></i><h3>${t('feed_error')}</h3>
      <p>${t('feed_error_hint')}</p><button type="button" class="btn">${t('retry')}</button>`;
    error.querySelector('button').addEventListener('click', () => {
      fs.error = false;
      error.remove();
      loadFeed(tab, { reset, focus });
    });
    container.appendChild(error);
    return;
  }
  if (reset) container.innerHTML = '';
  const endEl = container.querySelector('.feed-end');
  if (endEl) endEl.remove();
  data.items.forEach(item => {
    if (container.querySelector(`.slide[data-id="${item.id}"]`)) return;
    const slide = createSlide(item);
    container.appendChild(slide);
    container._io.observe(slide);
    fs.items.push(item);
  });
  fs.offset += data.items.length;
  fs.hasMore = data.has_more;
  if (!container.querySelector('.slide')) {
    const empty = document.createElement('div');
    empty.className = 'feed-end';
    const isFollowing = tab === 'following';
    empty.innerHTML = `<i class="fas ${isFollowing ? 'fa-user-plus' : 'fa-clapperboard'}"></i>
      <h3>${t(isFollowing ? 'empty_following_title' : 'empty_feed_title')}</h3>
      <p>${t(isFollowing ? 'empty_following_sub' : 'empty_feed_sub')}</p>
      <button class="btn" id="emptyFeedBtn"><i class="fas ${isFollowing ? 'fa-compass' : 'fa-cloud-arrow-up'}"></i> ${t(isFollowing ? 'find_creators' : 'upload_first')}</button>`;
    container.appendChild(empty);
    empty.querySelector('#emptyFeedBtn').addEventListener('click', () => isFollowing ? showView('discover') : openUpload());
  } else if (!fs.hasMore) {
    const end = document.createElement('div');
    end.className = 'feed-end';
    end.innerHTML = `<i class="fas fa-circle-check"></i><h3>${t('end_title')}</h3><p>${t('end_sub')}</p>
      <button class="btn btn-ghost btn-sm"><i class="fas fa-rotate-right"></i> ${t('refresh_feed')}</button>`;
    end.querySelector('button').addEventListener('click', () => loadFeed(tab, { reset: true }));
    container.appendChild(end);
  }
  // автозапуск первого слайда
  if (reset && container._active === null) {
    const first = container.querySelector('.slide');
    if (first) setTimeout(() => {
      if (container._feedRequest !== requestId || !first.isConnected || state.view !== 'feed') return;
      container._active = first; playSlide(first);
    }, 120);
  }
}

function setupFeedSentinel() {
  const container = $('#feedScroll');
  if (!container) return;
  // дозагрузка при приближении к концу
  container.addEventListener('scroll', () => {
    const fs = feedState(state.feedTab);
    if (fs.loading || !fs.hasMore || fs.error) return;
    if (container.scrollTop + container.clientHeight * 2.5 >= container.scrollHeight) loadFeed(state.feedTab);
  }, { passive: true });
}

/* ---------------- Действия с Creal ---------------- */
async function doLike(slide, { x = null, y = null, force = false } = {}) {
  const item = slide._item;
  const btn = slide.querySelector('[data-act="like"]');
  const wasLiked = item.is_liked;
  if (force && wasLiked) { burst(slide, x, y); return; }
  item.is_liked = !wasLiked;
  item.likes_count += item.is_liked ? 1 : -1;
  btn.classList.toggle('liked', item.is_liked);
  btn.querySelector('[data-like-count]').textContent = fmtCount(item.likes_count);
  if (item.is_liked) burst(slide, x, y);
  const d = await api(`/like_creal/${item.id}`, { method: 'POST' });
  if (d.success) {
    item.is_liked = d.is_liked; item.likes_count = d.likes_count;
    btn.classList.toggle('liked', d.is_liked);
    btn.querySelector('[data-like-count]').textContent = fmtCount(d.likes_count);
  }
}
function burst(slide, x, y) {
  const layer = slide.querySelector('.burst-layer');
  if (!layer) return;
  const r = layer.getBoundingClientRect();
  const cx = x ?? r.width / 2, cy = y ?? r.height / 2;
  const heart = document.createElement('i');
  heart.className = 'fas fa-heart burst-heart';
  heart.style.left = cx + 'px'; heart.style.top = cy + 'px';
  layer.appendChild(heart);
  setTimeout(() => heart.remove(), 950);
  for (let i = 0; i < 6; i++) {
    const m = document.createElement('i');
    m.className = 'fas fa-heart mini-heart';
    m.style.left = (cx + (Math.random() * 60 - 30)) + 'px';
    m.style.top = (cy + (Math.random() * 30 - 15)) + 'px';
    m.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
    m.style.setProperty('--rot', (Math.random() * 60 - 30) + 'deg');
    m.style.color = Math.random() > 0.5 ? 'var(--accent-gold)' : 'var(--danger)';
    layer.appendChild(m);
    setTimeout(() => m.remove(), 1150);
  }
}
async function doBookmark(slide) {
  const item = slide._item;
  const btn = slide.querySelector('[data-act="bookmark"]');
  const d = await api(`/api/creal/${item.id}/bookmark`, { method: 'POST' });
  if (!d.success) return;
  item.is_saved = d.is_saved;
  btn.classList.toggle('saved', d.is_saved);
  state.savedLoaded = false;
  showToast(t(d.is_saved ? 'saved_add' : 'saved_remove'), 'info');
}
async function doShare(item) {
  const url = location.origin + '/c/' + item.id;
  if (navigator.share) {
    try { await navigator.share({ title: 'Creal', text: item.description || 'Creal', url }); return; } catch (e) { /* отмена */ }
  }
  try { await navigator.clipboard.writeText(url); showToast(t('link_copied'), 'info'); }
  catch (e) { prompt('URL:', url); }
}
async function doDeleteCreal(slide) {
  if (!confirm(t('confirm_delete_creal'))) return;
  const d = await api(`/api/creal/${slide._item.id}/delete`, { method: 'POST' });
  if (d.success) {
    showToast(d.message || t('creal_deleted'));
    const container = slide.parentElement;
    const next = slide.nextElementSibling || slide.previousElementSibling;
    slide.remove();
    if (container && container._active === slide) container._active = null;
    if (next && next._video && container) { next.scrollIntoView(); }
    state.savedLoaded = false;
    state.discover.loaded = false;
  } else showToast(d.message || t('error_network'), 'error');
}

/* ---------------- Подписки ---------------- */
async function doFollow(username, btn) {
  const d = await api(`/api/follow/${username}`, { method: 'POST' });
  if (!d.success) { showToast(d.message || t('error_network'), 'error'); return; }
  showToast(t(d.is_following ? 'follow_toast' : 'unfollow_toast'), 'info');
  syncFollowButtons(username, d.is_following);
  const fs = state.feeds.following; if (fs) { fs.hasMore = true; fs.offset = 0; }
  if (IS_PROFILE && window._profileReload) window._profileReload();
}
function syncFollowButtons(username, following) {
  $$(`[data-follow="${CSS.escape(username)}"]`).forEach(el => {
    el.classList.toggle('following', following);
    if (el.classList.contains('rail-follow')) el.innerHTML = `<i class="fas ${following ? 'fa-check' : 'fa-plus'}"></i>`;
    else el.textContent = following ? t('following_btn') : t('follow');
  });
}

/* ---------------- Комментарии ---------------- */
function commentHTML(c) {
  const a = c.author || { username: '?', display_name: '?', avatar_url: '/avatar/ghost.svg', verified: false };
  return `<div class="comment-item" data-id="${c.id}">
    <img src="${esc(a.avatar_url)}" alt="" onclick="location.href='/user/${esc(a.username)}'">
    <div class="ci-main">
      <div class="ci-head"><b onclick="location.href='/user/${esc(a.username)}'">${esc(a.display_name)}</b>${verifiedBadge(a)}<time>${timeAgo(c.timestamp)}</time></div>
      <div class="ci-text">${esc(c.text)}</div>
      <div class="ci-actions">
        <button class="ci-like ${c.is_liked ? 'liked' : ''}" data-cid="${c.id}"><i class="fas fa-heart"></i> <span>${c.likes_count || ''}</span></button>
        ${c.can_delete ? `<button class="ci-del" data-cid="${c.id}"><i class="fas fa-trash-alt"></i> ${t('delete')}</button>` : ''}
      </div>
    </div>
  </div>`;
}
function showSectionError(container, retry, { grid = false } = {}) {
  container.innerHTML = `<div class="empty" role="alert" ${grid ? 'style="column-span:all"' : ''}>
    <i class="fas fa-circle-exclamation"></i><p>${t('section_error')}</p>
    <button type="button" class="btn btn-ghost">${t('retry')}</button></div>`;
  container.querySelector('button').addEventListener('click', retry);
}

async function openComments(type, id) {
  const request = { type, id };
  state.comments = request;
  const panel = $('#commentsPanel');
  const list = $('#commentsList');
  $('#notifPanel').classList.remove('open');
  panel.classList.add('open');
  list.innerHTML = '<div class="empty"><i class="fas fa-spinner fa-spin"></i></div>';
  let d;
  try { d = await api(`/api/comments/${type}/${id}`, { silent: true }); } catch (e) { d = null; }
  if (state.comments !== request) return;
  if (!d || !d.success || !Array.isArray(d.comments)) {
    $('#commentsTitle').textContent = t('comments_title');
    showSectionError(list, () => openComments(type, id));
    return;
  }
  $('#commentsTitle').textContent = `${t('comments_title')} · ${d.comments_count ?? 0}`;
  if (!d.comments.length) {
    list.innerHTML = `<div class="empty"><i class="far fa-comments"></i><p>${t('no_comments')}</p></div>`;
  } else {
    list.innerHTML = d.comments.map(commentHTML).join('');
  }
  if (window.innerWidth > 768) $('#commentInput').focus();
}
function closeComments() { $('#commentsPanel').classList.remove('open'); state.comments = null; }

function updateCommentCount(type, id, count) {
  $$(`[data-cc="${type}:${id}"]`).forEach(el => { el.textContent = fmtCount(count); });
  const slide = $(`#feedScroll .slide[data-id="${id}"]`) || $(`#fmScroll .slide[data-id="${id}"]`);
  if (slide && slide._item) slide._item.comments_count = count;
}

/* ---------------- Уведомления ---------------- */
function updateBadge(n) {
  state.unread = n;
  $$('.notif-badge').forEach(b => {
    b.textContent = n > 99 ? '99+' : n;
    b.classList.toggle('hidden', !n);
  });
}
async function openNotifications() {
  const panel = $('#notifPanel');
  closeComments();
  panel.classList.add('open');
  const body = $('#notifList');
  const requestId = body._requestId = (body._requestId || 0) + 1;
  body.innerHTML = '<div class="empty"><i class="fas fa-spinner fa-spin"></i></div>';
  let d;
  try { d = await api('/api/notifications', { silent: true }); } catch (e) { d = null; }
  if (body._requestId !== requestId || !panel.classList.contains('open')) return;
  if (!d || !d.success || !Array.isArray(d.items)) {
    showSectionError(body, openNotifications);
    return;
  }
  if (!d.items.length) {
    body.innerHTML = `<div class="empty"><i class="far fa-bell"></i><p>${t('no_notifs')}</p></div>`;
  } else {
    body.innerHTML = d.items.map(n => {
      const icons = { like_creal: 'fa-heart', like_post: 'fa-heart', comment: 'fa-comment', follow: 'fa-user-plus' };
      const texts = { like_creal: t('notif_like_creal'), like_post: t('notif_like_post'), comment: t('notif_comment'), follow: t('notif_follow') };
      return `<div class="notif-item ${n.is_read ? '' : 'unread'}" data-type="${n.type}" data-tt="${n.target_type}" data-tid="${n.target_id}" data-user="${esc(n.actor.username)}">
        <img src="${esc(n.actor.avatar_url)}" alt="">
        <div class="ni-main"><b>${esc(n.actor.display_name)}</b> ${texts[n.type] || ''}
          ${n.snippet ? `<span class="ni-snippet">${esc(n.snippet)}</span>` : ''}
          <time>${timeAgo(n.timestamp)}</time></div>
        <span class="ni-type ${n.type}"><i class="fas ${icons[n.type] || 'fa-bell'}"></i></span>
      </div>`;
    }).join('');
  }
  try {
    const result = await api('/api/notifications/read', { method: 'POST', silent: true });
    if (result.success) updateBadge(0);
  } catch (e) { /* Keep the unread badge when marking as read fails. */ }
}
function startNotifPolling() {
  setInterval(async () => {
    if ($('#notifPanel').classList.contains('open') || document.hidden) return;
    try {
      const d = await api('/api/unread', { silent: true });
      if (d.success) updateBadge(d.unread);
    } catch (e) { /* Retry at the next poll. */ }
  }, 45000);
}

/* ---------------- Поиск ---------------- */
let searchTimer = null;
let searchRequest = 0;
function openSearch() {
  clearTimeout(searchTimer);
  searchRequest++;
  $('#searchOverlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  const inp = $('#searchInput');
  inp.value = '';
  renderRecent();
  $('#searchResults').innerHTML = `<div class="empty"><i class="fas fa-magnifying-glass"></i><p>${t('search_hint')}</p></div>`;
  setTimeout(() => inp.focus(), 60);
}
function closeSearch() {
  clearTimeout(searchTimer);
  searchRequest++;
  $('#searchOverlay').classList.remove('open');
  document.body.style.overflow = '';
}
function getRecent() { try { return JSON.parse(localStorage.getItem('creal_recent') || '[]'); } catch (e) { return []; } }
function addRecent(q) {
  if (!q.trim()) return;
  let r = getRecent().filter(x => x !== q); r.unshift(q); r = r.slice(0, 8);
  localStorage.setItem('creal_recent', JSON.stringify(r));
}
function renderRecent() {
  const r = getRecent();
  const box = $('#searchRecent');
  if (!r.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="search-group"><h4>${t('recent')} · <a href="#" id="clearRecent" style="font-size:0.75rem">${t('clear')}</a></h4>
    <div class="recent-tags">${r.map(q => `<button class="tag-chip" data-q="${esc(q)}"><i class="fas fa-clock-rotate-left"></i> ${esc(q)}</button>`).join('')}</div></div>`;
  $('#clearRecent').addEventListener('click', ev => { ev.preventDefault(); localStorage.removeItem('creal_recent'); renderRecent(); });
  box.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => {
    clearTimeout(searchTimer);
    $('#searchInput').value = b.dataset.q;
    runSearch(b.dataset.q);
  }));
}
async function runSearch(q) {
  const box = $('#searchResults');
  const requestId = ++searchRequest;
  if (!q.trim()) { box.innerHTML = `<div class="empty"><i class="fas fa-magnifying-glass"></i><p>${t('search_hint')}</p></div>`; renderRecent(); return; }
  $('#searchRecent').innerHTML = '';
  box.innerHTML = '<div class="empty" role="status"><i class="fas fa-spinner fa-spin"></i></div>';
  let d;
  try { d = await api('/api/search?q=' + encodeURIComponent(q), { silent: true }); } catch (e) { d = null; }
  if (requestId !== searchRequest) return;
  if (!d || !d.success || !Array.isArray(d.users) || !Array.isArray(d.tags) || !Array.isArray(d.posts)) {
    showSectionError(box, () => { if ($('#searchInput').value === q) runSearch(q); });
    return;
  }
  let html = '';
  if (d.users.length) {
    html += `<div class="search-group"><h4>${t('users_group')}</h4>` + d.users.map(u => `
      <div class="search-row" data-user="${esc(u.username)}">
        <img src="${esc(u.avatar_url)}" alt="">
        <div class="sr-main"><div class="sr-title">${esc(u.display_name)}${verifiedBadge(u)}</div><div class="sr-sub">@${esc(u.username)} · ${fmtCount(u.followers)} ${t('followers_label')}</div></div>
        ${u.is_self ? '' : `<button class="btn btn-sm btn-follow ${u.is_following ? 'following btn-ghost' : ''}" data-follow="${esc(u.username)}">${u.is_following ? t('following_btn') : t('follow')}</button>`}
      </div>`).join('') + '</div>';
  }
  if (d.tags.length) {
    html += `<div class="search-group"><h4>${t('tags_group')}</h4>` + d.tags.map(tg => `
      <div class="search-row" data-goto-tag="${esc(tg.tag)}"><span class="sr-icon"><i class="fas fa-hashtag"></i></span>
        <div class="sr-main"><div class="sr-title">#${esc(tg.tag)}</div><div class="sr-sub">${tg.count} ${LANG === 'ru' ? 'видео' : 'videos'}</div></div>
      </div>`).join('') + '</div>';
  }
  if (d.posts.length) {
    html += `<div class="search-group"><h4>${t('posts_group')}</h4>` + d.posts.map(p => `
      <div class="search-row" data-post="${p.id}"><span class="sr-icon"><i class="fas fa-newspaper"></i></span>
        <div class="sr-main"><div class="sr-title">${esc(p.title)}</div><div class="sr-sub">@${esc(p.author.username)} · ${esc(p.content.slice(0, 80))}</div></div>
      </div>`).join('') + '</div>';
  }
  box.innerHTML = html || `<div class="empty"><i class="far fa-face-frown"></i><p>${t('nothing_found')}</p></div>`;
  box.querySelectorAll('[data-user]').forEach(row => row.addEventListener('click', ev => {
    if (ev.target.closest('[data-follow]')) return;
    addRecent(q); location.href = '/user/' + row.dataset.user;
  }));
  box.querySelectorAll('[data-goto-tag]').forEach(row => row.addEventListener('click', () => { addRecent(q); closeSearch(); goTag(row.dataset.gotoTag); }));
  box.querySelectorAll('[data-post]').forEach(row => row.addEventListener('click', () => { addRecent(q); closeSearch(); showView('posts'); openComments('post', Number(row.dataset.post)); }));
}

/* ---------------- Интересное ---------------- */
function tileHTML(item) {
  return `<div class="tile" data-id="${item.id}">
    ${item.video_missing
      ? `<div class="tile-fallback"><i class="fas fa-film"></i></div>`
      : `<video muted loop playsinline preload="metadata" src="${esc(item.video_url)}"></video>`}
    <span class="tile-play"><i class="fas fa-play"></i></span>
    <div class="tile-overlay">
      <div class="tile-views"><i class="fas fa-play"></i> ${fmtCount(item.views)}</div>
      <div class="tile-author"><img src="${esc(item.author.avatar_url)}" alt=""> @${esc(item.author.username)}</div>
    </div>
  </div>`;
}
function bindGrid(container, tabName) {
  container.querySelectorAll('.tile').forEach(tile => {
    const v = tile.querySelector('video');
    if (v) {
      tile.addEventListener('pointerenter', () => { if (window.matchMedia('(hover:hover)').matches) v.play().catch(() => {}); });
      tile.addEventListener('pointerleave', () => { v.pause(); });
    }
    tile.addEventListener('click', () => openFeedModal(tabName, Number(tile.dataset.id)));
  });
}
async function loadDiscover(force = false) {
  if (state.discover.loaded && !force) { renderDiscoverTag(); return; }
  const grid = $('#discoverGrid');
  const requestId = state.discover.requestId = (state.discover.requestId || 0) + 1;
  // Invalidate any in-flight hashtag result while the whole section reloads.
  grid._discoverRequest = (grid._discoverRequest || 0) + 1;
  grid.innerHTML = '<div class="empty" style="column-span:all" role="status"><i class="fas fa-spinner fa-spin"></i></div>';
  let d;
  try { d = await api('/api/trending', { silent: true }); } catch (e) { d = null; }
  if (state.discover.requestId !== requestId) return;
  if (!d || !d.success || !Array.isArray(d.tags) || !Array.isArray(d.creators) || !Array.isArray(d.grid)) {
    state.discover.loaded = false;
    showSectionError(grid, () => loadDiscover(true), { grid: true });
    return;
  }
  state.discover.data = d;
  state.discover.loaded = true;
  const chips = $('#tagChips');
  chips.innerHTML = `<button class="tag-chip ${!state.discover.tag ? 'active' : ''}" data-tag-chip=""><i class="fas fa-fire"></i> ${t('all_tags')}</button>` +
    d.tags.map(tg => `<button class="tag-chip ${state.discover.tag === tg.tag ? 'active' : ''}" data-tag-chip="${esc(tg.tag)}" title="${fmtCount(tg.views)} ${t('views')}">
      <i class="fas fa-hashtag"></i> ${esc(tg.tag)} <span class="tc-count">${tg.count}</span></button>`).join('');
  const creators = $('#creatorRow');
  creators.innerHTML = d.creators.map(u => `
    <div class="creator-card glass">
      <img src="${esc(u.avatar_url)}" alt="" onclick="location.href='/user/${esc(u.username)}'">
      <div class="cc-name" onclick="location.href='/user/${esc(u.username)}'">${esc(u.display_name)}${verifiedBadge(u)}</div>
      <div class="cc-meta">@${esc(u.username)} · ${fmtCount(u.followers)} ${t('followers_label')}</div>
      <button class="btn btn-sm btn-follow ${u.is_following ? 'following btn-ghost' : ''}" data-follow="${esc(u.username)}">${u.is_following ? t('following_btn') : t('follow')}</button>
    </div>`).join('');
  renderDiscoverTag();
}
async function renderDiscoverTag() {
  const grid = $('#discoverGrid');
  const title = $('#discoverTitle');
  const tag = state.discover.tag;
  const requestId = grid._discoverRequest = (grid._discoverRequest || 0) + 1;
  if (tag) {
    title.innerHTML = `<i class="fas fa-hashtag"></i> ${esc(tag)} <button class="btn btn-ghost btn-sm" id="clearTag" style="margin-left:8px"><i class="fas fa-xmark"></i> ${t('all_tags')}</button>`;
    $('#clearTag').addEventListener('click', () => goTag(null));
    grid.innerHTML = '<div class="empty"><i class="fas fa-spinner fa-spin"></i></div>';
    let d;
    try { d = await api('/api/creals?tab=' + encodeURIComponent('tag:' + tag) + '&limit=50', { silent: true }); } catch (e) { d = null; }
    if (grid._discoverRequest !== requestId || state.discover.tag !== tag) return;
    if (!d || !d.success || !Array.isArray(d.items)) {
      showSectionError(grid, renderDiscoverTag, { grid: true });
      return;
    }
    grid.innerHTML = d.items.length ? d.items.map(tileHTML).join('') : `<div class="empty" style="column-span:all"><i class="fas fa-hashtag"></i><p>${t('empty_tag')}</p></div>`;
    bindGrid(grid, 'tag:' + tag);
  } else {
    title.innerHTML = `<i class="fas fa-compass"></i> ${t('discover_title')}`;
    const items = (state.discover.data && state.discover.data.grid) || [];
    grid.innerHTML = items.length ? items.map(tileHTML).join('') : `<div class="empty" style="column-span:all"><i class="fas fa-clapperboard"></i><p>${t('empty_feed_sub')}</p></div>`;
    bindGrid(grid, 'foryou');
  }
  $$('#tagChips [data-tag-chip]').forEach(c => c.classList.toggle('active', (c.dataset.tagChip || null) === tag || (!tag && !c.dataset.tagChip)));
}
function goTag(tag) {
  state.discover.tag = tag || null;
  if (IS_PROFILE) { location.href = tag ? '/tag/' + encodeURIComponent(tag) : '/'; return; }
  showView('discover', { push: false });
  history.replaceState(null, '', tag ? '/tag/' + encodeURIComponent(tag) : '/');
}

/* ---------------- Сохранённые ---------------- */
async function loadSaved() {
  const grid = $('#savedGrid');
  const requestId = grid._requestId = (grid._requestId || 0) + 1;
  grid.innerHTML = '<div class="empty" style="column-span:all"><i class="fas fa-spinner fa-spin"></i></div>';
  let d;
  try { d = await api('/api/creals?tab=saved&limit=50', { silent: true }); } catch (e) { d = null; }
  if (grid._requestId !== requestId) return;
  if (!d || !d.success || !Array.isArray(d.items)) {
    state.savedLoaded = false;
    showSectionError(grid, loadSaved, { grid: true });
    return;
  }
  state.savedLoaded = true;
  if (!d.items.length) {
    grid.innerHTML = `<div class="empty glass" style="column-span:all"><i class="far fa-bookmark"></i><h3>${t('empty_saved_title')}</h3><p>${t('empty_saved_sub')}</p>
      <button class="btn" onclick="void 0" id="goFeedBtn"><i class="fas fa-house"></i> ${t('feed')}</button></div>`;
    const b = $('#goFeedBtn'); if (b) b.addEventListener('click', () => showView('feed'));
    return;
  }
  grid.innerHTML = d.items.map(tileHTML).join('');
  bindGrid(grid, 'saved');
}

/* ---------------- Посты ---------------- */
function postCardHTML(p) {
  return `<div class="post-card glass" data-id="${p.id}">
    <div class="pc-head">
      <img src="${esc(p.author.avatar_url)}" alt="" onclick="location.href='/user/${esc(p.author.username)}'">
      <div>
        <div class="pc-author" onclick="location.href='/user/${esc(p.author.username)}'">${esc(p.author.display_name)}${verifiedBadge(p.author)}</div>
        <div class="pc-time">@${esc(p.author.username)} · ${timeAgo(p.timestamp)}</div>
      </div>
      ${p.is_owner ? `<div class="pc-menu">
        <button class="icon-btn" data-pact="edit" title="${t('edit')}"><i class="fas fa-pen"></i></button>
        <button class="icon-btn" data-pact="delete" title="${t('delete')}"><i class="fas fa-trash-alt"></i></button>
      </div>` : ''}
    </div>
    <h3 class="pc-title">${esc(p.title)}</h3>
    <div class="pc-content">${esc(p.content)}</div>
    <div class="pc-actions">
      <button class="pc-action ${p.is_liked ? 'liked' : ''}" data-pact="like"><i class="fas fa-heart"></i> <span data-plc>${fmtCount(p.likes_count)}</span></button>
      <button class="pc-action" data-pact="comments" data-opens-panel><i class="far fa-comment-dots"></i> <span data-cc="post:${p.id}">${fmtCount(p.comments_count)}</span></button>
      <button class="pc-action" data-pact="share"><i class="fas fa-share"></i> ${t('share')}</button>
    </div>
  </div>`;
}
async function loadPosts(reset = false, author = null, container = null) {
  const list = container || $('#postsList');
  const ps = state.posts;
  if (!container) {
    if (ps.loading || (!ps.hasMore && !reset)) return;
    ps.loading = true;
    if (reset) { ps.offset = 0; ps.hasMore = true; list.innerHTML = '<div class="empty"><i class="fas fa-spinner fa-spin"></i></div>'; }
  }
  const params = new URLSearchParams({ offset: container ? 0 : ps.offset, limit: container ? 50 : 10 });
  if (author) params.set('author', author);
  const d = await api('/api/posts?' + params.toString());
  if (container) {
    list.innerHTML = d.items && d.items.length ? d.items.map(postCardHTML).join('') : `<div class="empty glass"><i class="far fa-newspaper"></i><p>${t('empty_profile_posts')}</p></div>`;
    return;
  }
  ps.loading = false; ps.loaded = true;
  if (reset) list.innerHTML = '';
  if (!d.items.length && !list.children.length) {
    list.innerHTML = `<div class="empty glass"><i class="far fa-newspaper"></i><p>${t('empty_posts')}</p></div>`;
  } else {
    d.items.forEach(p => list.insertAdjacentHTML('beforeend', postCardHTML(p)));
  }
  ps.offset += d.items.length;
  ps.hasMore = d.has_more;
}
function bindPostActions(list) {
  if (!list) return;
  list.addEventListener('click', async ev => {
    const btn = ev.target.closest('[data-pact]');
    if (!btn) return;
    const card = btn.closest('.post-card');
    const id = Number(card.dataset.id);
    const act = btn.dataset.pact;
    if (act === 'like') {
      const d = await api(`/like_post/${id}`, { method: 'POST' });
      if (d.success) {
        btn.classList.toggle('liked', d.is_liked);
        card.querySelector('[data-plc]').textContent = fmtCount(d.likes_count);
      }
    } else if (act === 'comments') openComments('post', id);
    else if (act === 'share') {
      const text = card.querySelector('.pc-title').textContent + '\n\n' + card.querySelector('.pc-content').textContent + '\n\n— Creal';
      try { await navigator.clipboard.writeText(text); showToast(t('text_copied'), 'info'); } catch (e) {}
    } else if (act === 'delete') {
      if (!confirm(t('confirm_delete_post'))) return;
      const d = await api(`/delete_post/${id}`, { method: 'POST' });
      if (d.success) { card.style.opacity = '0'; setTimeout(() => card.remove(), 250); showToast(d.message || t('post_deleted')); }
      else showToast(d.message || t('error_network'), 'error');
    } else if (act === 'edit') {
      state.posts.editId = id;
      $('#peTitle').value = card.querySelector('.pc-title').textContent;
      $('#peContent').value = card.querySelector('.pc-content').textContent;
      $('#postEditModal').classList.add('open');
    }
  });
}
function setupPosts() {
  bindPostActions($('#postsList'));
  bindPostActions($('#pfPosts'));

  // редактирование поста (общая модалка)
  $('#postEditClose').addEventListener('click', () => $('#postEditModal').classList.remove('open'));
  $('#postEditModal').addEventListener('click', ev => { if (ev.target === ev.currentTarget) ev.currentTarget.classList.remove('open'); });
  $('#postEditForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    const id = state.posts.editId;
    if (!id) return;
    const d = await api(`/api/post/${id}/edit`, { method: 'POST', body: { title: $('#peTitle').value.trim(), content: $('#peContent').value.trim() } });
    if (d.success) {
      $$(`.post-card[data-id="${id}"]`).forEach(old => { old.outerHTML = postCardHTML(d.post); });
      $('#postEditModal').classList.remove('open');
      showToast(d.message || t('post_updated'));
    } else showToast(d.message || t('error_network'), 'error');
  });

  const composer = $('#postComposer');
  if (!composer) return;
  composer.addEventListener('submit', async ev => {
    ev.preventDefault();
    const btn = composer.querySelector('button[type="submit"]');
    const title = composer.querySelector('[name="title"]').value.trim();
    const content = composer.querySelector('[name="content"]').value.trim();
    if (!title || !content) return;
    btn.disabled = true;
    const d = await api('/add_post', { method: 'POST', form: new FormData(composer) });
    btn.disabled = false;
    if (d.success) {
      showToast(d.message || t('post_updated'));
      const empty = $('#postsList .empty'); if (empty) empty.remove();
      $('#postsList').insertAdjacentHTML('afterbegin', postCardHTML(d.post));
      composer.reset();
    } else showToast(d.message || t('error_network'), 'error');
  });

  // бесконечная прокрутка постов
  const sentinel = $('#postsSentinel');
  new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && state.view === 'posts') loadPosts();
  }, { rootMargin: '600px' }).observe(sentinel);
}

/* ---------------- Модальная лента ---------------- */
let fmObserver = null;
async function openFeedModal(tabName, focusId) {
  const modal = $('#feedModal');
  const scroll = $('#fmScroll');
  modal.classList.add('open');
  document.body.style.overflow = 'hidden';
  scroll.innerHTML = '<div class="slide skeleton-slide"><div class="skeleton-card"></div></div>';
  const d = await api('/api/creals?tab=' + encodeURIComponent(tabName) + '&limit=50' + (focusId ? '&focus=' + focusId : ''));
  scroll.innerHTML = '';
  if (!d.success || !d.items.length) { closeFeedModal(); return; }
  if (fmObserver) fmObserver.disconnect();
  fmObserver = attachFeedObserver(scroll, { modal: true });
  d.items.forEach(item => {
    const slide = createSlide(item, { modal: true });
    scroll.appendChild(slide);
    fmObserver.observe(slide);
  });
  const target = scroll.querySelector(`.slide[data-id="${focusId}"]`) || scroll.firstElementChild;
  scroll.scrollTop = target.offsetTop;
  setTimeout(() => { scroll._active = target; playSlide(target); }, 150);
}
function closeFeedModal() {
  const scroll = $('#fmScroll');
  scroll.querySelectorAll('.slide-video').forEach(v => v.pause());
  if (fmObserver) { fmObserver.disconnect(); fmObserver = null; }
  scroll.innerHTML = '';
  $('#feedModal').classList.remove('open');
  document.body.style.overflow = '';
  if (state.view === 'feed' && $('#feedScroll')._active) playSlide($('#feedScroll')._active);
}

/* ---------------- Загрузка Creal ---------------- */
function openUpload() {
  if (state.uploading) { showToast(t('upload_busy'), 'info'); return; }
  state.uploadReturnFocus = document.activeElement;
  resetUpload();
  $('#uploadModal').classList.add('open');
  document.body.style.overflow = 'hidden';
  $('#dropZone').focus();
  loadTagSuggestions().catch(() => {});
}
function closeUpload() {
  if (state.uploading) { showToast(t('upload_busy'), 'info'); return; }
  $('#uploadModal').classList.remove('open');
  document.body.style.overflow = '';
  resetUpload();
  const previous = state.uploadReturnFocus;
  state.uploadReturnFocus = null;
  if (previous && previous.isConnected && typeof previous.focus === 'function') previous.focus();
}
function trapUploadFocus(ev) {
  const modal = $('#uploadModal');
  const focusable = Array.from(modal.querySelectorAll(
    'button:not([disabled]), a[href], input:not([disabled]):not([type=hidden]), textarea:not([disabled]), select:not([disabled]), video[controls], [tabindex]:not([tabindex="-1"])'
  )).filter(el => el.getClientRects().length > 0);
  const first = focusable[0], last = focusable[focusable.length - 1];
  if (!first) { ev.preventDefault(); modal.focus(); return; }
  if (!modal.contains(document.activeElement) || (ev.shiftKey && document.activeElement === first)) {
    ev.preventDefault();
    (ev.shiftKey ? last : first).focus();
  } else if (!ev.shiftKey && document.activeElement === last) {
    ev.preventDefault();
    first.focus();
  }
}
function resetUpload() {
  state.uploadFile = null;
  if (state.uploadPreviewUrl) URL.revokeObjectURL(state.uploadPreviewUrl);
  state.uploadPreviewUrl = null;
  const preview = $('#uploadPreview video');
  preview.removeAttribute('src');
  preview.load();
  $('#uploadStatus').textContent = '';
  $('#uploadProgress').setAttribute('aria-valuenow', '0');
  $('#uploadProgress').setAttribute('aria-label', t('upload_progress'));
  $('#videoFile').value = '';
  $('#dropZone').style.display = 'flex';
  $('#uploadPreview').classList.remove('show');
  $('#crealDesc').value = '';
  $('#soundTitle').value = '';
  $('#descCounter').textContent = '0/500';
  $('#uploadProgress').classList.remove('show');
  $('#uploadProgress .up-fill').style.width = '0%';
  $('#publishCreal').disabled = true;
  $('#publishCreal').innerHTML = `<i class="fas fa-cloud-arrow-up"></i> ${t('publish')}`;
}
async function loadTagSuggestions() {
  const box = $('#tagSuggest');
  const d = state.discover.data || await api('/api/trending');
  if (!d.success && !d.tags) return;
  const tags = (d.tags || []).slice(0, 6);
  box.innerHTML = tags.length ? `<small style="width:100%;color:var(--text-dim)">${t('tags_suggest')}</small>` +
    tags.map(tg => `<button type="button" data-sug="${esc(tg.tag)}">#${esc(tg.tag)}</button>`).join('') : '';
  box.querySelectorAll('[data-sug]').forEach(b => b.addEventListener('click', () => {
    const ta = $('#crealDesc');
    ta.value = (ta.value.trim() + ' #' + b.dataset.sug).trim();
    ta.dispatchEvent(new Event('input'));
    ta.focus();
  }));
}
function setUploadFile(file) {
  if (!file || state.uploading) return;
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  let error = '';
  if (!['mp4', 'mov', 'webm'].includes(ext)) error = t('bad_format');
  else if (!file.size) error = t('empty_video');
  else if (file.size >= 50 * 1024 * 1024) error = t('too_big');
  if (error) {
    $('#uploadStatus').textContent = error + (state.uploadFile ? ' ' + t('previous_file') : '');
    $('#videoFile').value = '';
    return;
  }
  $('#uploadStatus').textContent = '';
  $('#uploadProgress').classList.remove('show');
  if (state.uploadPreviewUrl) URL.revokeObjectURL(state.uploadPreviewUrl);
  state.uploadFile = file;
  const url = URL.createObjectURL(file);
  state.uploadPreviewUrl = url;
  // Allow selecting the same file again after an invalid replacement.
  $('#videoFile').value = '';
  const pv = $('#uploadPreview video');
  pv.src = url;
  $('#uploadPreview').classList.add('show');
  $('#dropZone').style.display = 'none';
  $('#uploadFileName').textContent = file.name;
  $('#uploadFileSize').textContent = (file.size / 1024 / 1024).toFixed(1) + ' MB';
  $('#publishCreal').disabled = false;
  // The drop zone is hidden after selection; keep keyboard focus in the dialog.
  $('#changeVideo').focus();
}
function publishCreal() {
  if (!state.uploadFile || state.uploading) return;
  state.uploading = true;
  const btn = $('#publishCreal');
  btn.disabled = true;
  $('#changeVideo').disabled = true;
  $('#uploadStatus').textContent = t('upload_progress') + ': 0%';
  $('#uploadProgress .up-fill').style.width = '0%';
  $('#uploadProgress').setAttribute('aria-valuenow', '0');
  btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${t('uploading')}`;
  const fd = new FormData();
  fd.append('video', state.uploadFile);
  fd.append('description', $('#crealDesc').value.trim());
  fd.append('sound_title', $('#soundTitle').value.trim());
  const xhr = new XMLHttpRequest();
  xhr.open('POST', '/upload_creal');
  xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
  xhr.setRequestHeader('X-CSRF-Token', CSRF);
  $('#uploadProgress').classList.add('show');
  xhr.upload.onprogress = ev => {
    if (ev.lengthComputable && ev.total) {
      const percent = Math.min(100, Math.round(ev.loaded / ev.total * 100));
      $('#uploadProgress .up-fill').style.width = percent + '%';
      $('#uploadProgress').setAttribute('aria-valuenow', String(percent));
      $('#uploadStatus').textContent = percent === 100 ? t('upload_processing') : t('upload_progress') + ': ' + percent + '%';
    }
  };
  xhr.onload = () => {
    let d = {};
    try { d = JSON.parse(xhr.responseText); } catch (e) {}
    state.uploading = false;
    $('#changeVideo').disabled = false;
    if (xhr.status === 200 && d.success) {
      showToast(d.message || t('published'));
      closeUpload();
      state.discover.loaded = false;
      // Profile pages do not have a feed container.
      if (IS_PROFILE) {
        location.href = '/c/' + d.creal.id;
        return;
      }
      state.feedTab = 'foryou';
      $$('.feed-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.tab === 'foryou'));
      showView('feed');
      loadFeed('foryou', { reset: true, focus: d.creal.id });
    } else {
      if (d.code === 'rate' || d.code === 'busy') {
        const seconds = Number(xhr.getResponseHeader('Retry-After'));
        const hint = Number.isFinite(seconds) && seconds > 0 ? ` ${t('retry_seconds')} ${Math.ceil(seconds)} ${t('seconds_unit')}` : '';
        $('#uploadStatus').textContent = t(d.code === 'rate' ? 'upload_rate' : 'upload_server_busy') + hint;
      } else {
        $('#uploadStatus').textContent = xhr.status === 413 ? t('too_big') : (d.message || t('upload_failed'));
      }
      btn.disabled = false;
      btn.innerHTML = `<i class="fas fa-cloud-arrow-up"></i> ${t('publish')}`;
    }
  };
  xhr.onerror = () => {
    state.uploading = false;
    $('#changeVideo').disabled = false;
    $('#uploadStatus').textContent = t('error_network');
    btn.disabled = false;
    btn.innerHTML = `<i class="fas fa-cloud-arrow-up"></i> ${t('publish')}`;
  };
  xhr.send(fd);
}

/* ---------------- Профиль ---------------- */
function initProfile() {
  const P = BOOT.profile;
  if (!P) return;
  $('#pfAvatar').src = P.avatar_url;
  $('#pfName').innerHTML = esc(P.display_name) + verifiedBadge(P);
  $('#pfHandle').textContent = '@' + P.username;
  $('#pfBio').textContent = P.bio || '';
  $('#pfBio').style.display = P.bio ? 'block' : 'none';
  const stats = [
    { n: P.creals_count, l: t('creals_stat'), static: true },
    { n: P.followers, l: t('followers'), type: 'followers', id: 'statFollowers' },
    { n: P.following, l: t('following_stat'), type: 'following', id: 'statFollowing' },
    { n: P.likes_received, l: t('likes_stat'), static: true },
  ];
  $('#pfStats').innerHTML = stats.map(s =>
    `<button class="stat-btn ${s.static ? 'static' : ''}" ${s.id ? `id="${s.id}"` : ''} ${s.type ? `data-conn="${s.type}"` : ''}><b>${fmtCount(s.n)}</b><span>${s.l}</span></button>`).join('');
  const actions = $('#pfActions');
  if (P.is_self) {
    actions.innerHTML = `<button class="btn btn-ghost" id="editProfileBtn"><i class="fas fa-pen"></i> ${t('edit_profile')}</button>`;
    $('#editProfileBtn').addEventListener('click', openEditProfile);
    $('#pfAvatarUpload').style.display = 'flex';
  } else {
    actions.innerHTML = `<button class="btn btn-follow ${P.is_following ? 'following btn-ghost' : ''}" data-follow="${esc(P.username)}">${P.is_following ? t('following_btn') : t('follow')}</button>
      <button class="btn btn-ghost" id="shareProfile"><i class="fas fa-share"></i></button>`;
    $('#shareProfile').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(location.origin + '/user/' + P.username); showToast(t('link_copied'), 'info'); } catch (e) {}
    });
  }
  // вкладки
  const tabs = [{ id: 'creals', label: t('creals_tab'), icon: 'fa-clapperboard' }, { id: 'posts', label: t('posts_tab'), icon: 'fa-newspaper' }];
  if (P.is_self) tabs.push({ id: 'saved', label: t('saved_tab'), icon: 'fa-bookmark' }, { id: 'liked', label: t('liked_tab'), icon: 'fa-heart' });
  $('#pfTabs').innerHTML = tabs.map((tb, i) =>
    `<button class="ptab ${i === 0 ? 'active' : ''}" data-ptab="${tb.id}"><i class="fas ${tb.icon}"></i> ${tb.label}</button>`).join('');
  $('#pfTabs').addEventListener('click', ev => {
    const b = ev.target.closest('[data-ptab]');
    if (!b) return;
    $$('#pfTabs .ptab').forEach(x => x.classList.toggle('active', x === b));
    loadProfileTab(b.dataset.ptab);
  });
  loadProfileTab('creals');

  window._profileReload = async () => {
    const d = await api('/api/user/' + P.username);
    if (d.success) {
      const el = $('#statFollowers b'); if (el) el.textContent = fmtCount(d.user.followers);
    }
  };

  // подписчики / подписки
  $('#pfStats').addEventListener('click', ev => {
    const b = ev.target.closest('[data-conn]');
    if (b) openConnections(b.dataset.conn);
  });

  // аватар
  const avInput = $('#avatarInput');
  if (avInput) avInput.addEventListener('change', async () => {
    if (!avInput.files[0]) return;
    const fd = new FormData();
    fd.append('file', avInput.files[0]);
    const d = await api('/upload_avatar', { method: 'POST', form: fd });
    if (d.success) {
      showToast(t('avatar_updated'));
      const u = d.avatar_url + '?t=' + Date.now();
      $('#pfAvatar').src = u;
      const side = $('#sideUser img'); if (side) side.src = u;
    } else showToast(d.message || t('error_network'), 'error');
    avInput.value = '';
  });

  // редактирование профиля
  $('#editProfileForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    const d = await api('/api/profile/edit', { method: 'POST', body: {
      display_name: $('#edName').value.trim(),
      bio: $('#edBio').value.trim(),
      language: $('#edLang').value,
    }});
    if (d.success) { showToast(t('profile_updated')); setTimeout(() => location.reload(), 600); }
    else showToast(d.message || t('error_network'), 'error');
  });
}
async function loadProfileTab(tab) {
  const P = BOOT.profile;
  const grid = $('#pfGrid');
  const posts = $('#pfPosts');
  grid.style.display = tab === 'posts' ? 'none' : 'block';
  posts.style.display = tab === 'posts' ? 'block' : 'none';
  if (tab === 'posts') { await loadPosts(false, P.username, posts); return; }
  grid.innerHTML = '<div class="empty"><i class="fas fa-spinner fa-spin"></i></div>';
  const tabMap = { creals: 'user:' + P.username, saved: 'saved', liked: 'liked' };
  const d = await api('/api/creals?tab=' + encodeURIComponent(tabMap[tab]) + '&limit=50');
  if (!d.items || !d.items.length) {
    grid.innerHTML = `<div class="empty glass" style="column-span:all"><i class="fas fa-clapperboard"></i><p>${t('empty_profile_creals')}</p></div>`;
    return;
  }
  grid.innerHTML = d.items.map(tileHTML).join('');
  bindGrid(grid, tabMap[tab]);
}
function openEditProfile() {
  const P = BOOT.profile;
  $('#edName').value = P.display_name;
  $('#edBio').value = P.bio || '';
  $('#edLang').value = LANG;
  $('#editModal').classList.add('open');
}
async function openConnections(type) {
  const P = BOOT.profile;
  $('#connTitle').textContent = t(type === 'followers' ? 'connections_followers' : 'connections_following');
  const body = $('#connList');
  body.innerHTML = '<div class="empty"><i class="fas fa-spinner fa-spin"></i></div>';
  $('#connModal').classList.add('open');
  const d = await api(`/api/user/${P.username}/connections?type=${type}`);
  if (!d.success || !d.users.length) { body.innerHTML = `<div class="empty"><i class="far fa-user"></i><p>${t('no_users')}</p></div>`; return; }
  body.innerHTML = d.users.map(u => `
    <div class="user-row">
      <img src="${esc(u.avatar_url)}" alt="" onclick="location.href='/user/${esc(u.username)}'">
      <div class="ur-main" onclick="location.href='/user/${esc(u.username)}'">
        <div class="ur-name">${esc(u.display_name)}${verifiedBadge(u)}</div>
        <div class="ur-handle">@${esc(u.username)}</div>
      </div>
      ${u.is_self ? '' : `<button class="btn btn-sm btn-follow ${u.is_following ? 'following btn-ghost' : ''}" data-follow="${esc(u.username)}">${u.is_following ? t('following_btn') : t('follow')}</button>`}
    </div>`).join('');
}

/* ---------------- Глобальные обработчики ---------------- */
function setupGlobal() {
  // подписки везде
  document.addEventListener('click', ev => {
    const f = ev.target.closest('[data-follow]');
    if (f) { ev.preventDefault(); ev.stopPropagation(); doFollow(f.dataset.follow, f); return; }
    const h = ev.target.closest('.hashtag');
    if (h) { ev.stopPropagation(); goTag(h.dataset.tag.toLowerCase()); return; }
    const chip = ev.target.closest('[data-tag-chip]');
    if (chip) { goTag(chip.dataset.tagChip || null); return; }
  });

  // закрытие панелей по клику вне
  document.addEventListener('pointerdown', ev => {
    const cp = $('#commentsPanel'), np = $('#notifPanel');
    if (cp.classList.contains('open') && !cp.contains(ev.target) && !ev.target.closest('[data-opens-panel]')) closeComments();
    if (np.classList.contains('open') && !np.contains(ev.target) && !ev.target.closest('[data-opens-panel]')) np.classList.remove('open');
  });

  // комментарии: отправка, лайк, удаление
  $('#commentForm').addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!state.comments) return;
    const inp = $('#commentInput');
    const text = inp.value.trim();
    if (!text) return;
    inp.value = '';
    const { type, id } = state.comments;
    const d = await api(`/api/comments/${type}/${id}`, { method: 'POST', body: { text } });
    if (d.success) {
      const list = $('#commentsList');
      const empty = list.querySelector('.empty'); if (empty) empty.remove();
      list.insertAdjacentHTML('afterbegin', commentHTML(d.comment));
      $('#commentsTitle').textContent = `${t('comments_title')} · ${d.comments_count}`;
      updateCommentCount(type, id, d.comments_count);
    } else showToast(d.message || t('error_network'), 'error');
  });
  $('#commentsList').addEventListener('click', async ev => {
    const like = ev.target.closest('.ci-like');
    const del = ev.target.closest('.ci-del');
    if (like) {
      const d = await api(`/api/comment/${like.dataset.cid}/like`, { method: 'POST' });
      if (d.success) { like.classList.toggle('liked', d.is_liked); like.querySelector('span').textContent = d.likes_count || ''; }
    } else if (del) {
      const d = await api(`/api/comment/${del.dataset.cid}/delete`, { method: 'POST' });
      if (d.success) {
        del.closest('.comment-item').remove();
        $('#commentsTitle').textContent = `${t('comments_title')} · ${d.comments_count}`;
        if (state.comments) updateCommentCount(state.comments.type, state.comments.id, d.comments_count);
        if (!$('#commentsList').children.length) $('#commentsList').innerHTML = `<div class="empty"><i class="far fa-comments"></i><p>${t('no_comments')}</p></div>`;
      }
    }
  });
  $$('.emoji-row button').forEach(b => b.addEventListener('click', () => {
    const inp = $('#commentInput'); inp.value += b.textContent; inp.focus();
  }));
  $('#commentsClose').addEventListener('click', closeComments);

  // уведомления
  $('#notifClose').addEventListener('click', () => $('#notifPanel').classList.remove('open'));
  $('#notifList').addEventListener('click', ev => {
    const item = ev.target.closest('.notif-item');
    if (!item) return;
    $('#notifPanel').classList.remove('open');
    const { type, tt, tid, user } = item.dataset;
    if (type === 'follow') location.href = '/user/' + user;
    else if (tt === 'creal') {
      if (IS_PROFILE) location.href = '/c/' + tid;
      else { showView('feed'); openFeedModal('foryou', Number(tid)); }
    } else if (tt === 'post') {
      if (IS_PROFILE) location.href = '/';
      else { showView('posts'); openComments('post', Number(tid)); }
    }
  });
  $$('[data-open-notifs]').forEach(b => b.addEventListener('click', openNotifications));

  // поиск
  $$('[data-open-search]').forEach(b => b.addEventListener('click', openSearch));
  $('#searchClose').addEventListener('click', closeSearch);
  $('#searchInput').addEventListener('input', ev => {
    clearTimeout(searchTimer);
    searchRequest++;
    searchTimer = setTimeout(() => runSearch(ev.target.value), 260);
  });
  $('#searchInput').addEventListener('keydown', ev => { if (ev.key === 'Enter') addRecent(ev.target.value); });
  $('#searchOverlay').addEventListener('click', ev => { if (ev.target === ev.currentTarget) closeSearch(); });

  // загрузка
  $$('[data-open-upload]').forEach(b => b.addEventListener('click', openUpload));
  $('#uploadClose').addEventListener('click', closeUpload);
  $('#uploadModal').addEventListener('click', ev => { if (ev.target === ev.currentTarget) closeUpload(); });
  const dz = $('#dropZone');
  dz.addEventListener('click', () => $('#videoFile').click());
  $('#videoFile').addEventListener('change', ev => setUploadFile(ev.target.files[0]));
  ['dragover', 'dragenter'].forEach(evt => dz.addEventListener(evt, ev => { ev.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(evt => dz.addEventListener(evt, ev => { ev.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', ev => setUploadFile(ev.dataTransfer.files[0]));
  $('#changeVideo').addEventListener('click', () => $('#videoFile').click());
  $('#crealDesc').addEventListener('input', ev => {
    const n = ev.target.value.length;
    const c = $('#descCounter');
    c.textContent = `${n}/500`;
    c.classList.toggle('limit', n > 480);
    if (n > 500) ev.target.value = ev.target.value.slice(0, 500);
  });
  $('#publishCreal').addEventListener('click', publishCreal);

  // модальная лента
  $('#fmClose').addEventListener('click', closeFeedModal);

  // подсказки ленты
  const fu = $('#feedUp'), fd = $('#feedDown'), shk = $('#shortcutsHint');
  if (fu) fu.addEventListener('click', () => { const c = $('#feedScroll'); c.scrollBy({ top: -c.clientHeight, behavior: 'smooth' }); });
  if (fd) fd.addEventListener('click', () => { const c = $('#feedScroll'); c.scrollBy({ top: c.clientHeight, behavior: 'smooth' }); });
  if (shk) shk.addEventListener('click', () => $('#shortcutsModal').classList.add('open'));
  $('#shortcutsModal').addEventListener('click', ev => { if (ev.target === ev.currentTarget) ev.currentTarget.classList.remove('open'); });

  // модалки профиля
  const ec = $('#editClose'), cc = $('#connClose');
  if (ec) ec.addEventListener('click', () => $('#editModal').classList.remove('open'));
  if (cc) cc.addEventListener('click', () => $('#connModal').classList.remove('open'));
  const em = $('#editModal'), cm = $('#connModal');
  if (em) em.addEventListener('click', ev => { if (ev.target === ev.currentTarget) em.classList.remove('open'); });
  if (cm) cm.addEventListener('click', ev => { if (ev.target === ev.currentTarget) cm.classList.remove('open'); });

  // горячие клавиши
  $('#shortcutsClose').addEventListener('click', () => $('#shortcutsModal').classList.remove('open'));
  document.addEventListener('keydown', ev => {
    if ($('#uploadModal').classList.contains('open')) {
      if (ev.key === 'Escape') { ev.preventDefault(); closeUpload(); }
      else if (ev.key === 'Tab') trapUploadFocus(ev);
      return;
    }
    const active = document.activeElement;
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) || active.isContentEditable;
    const activatingControl = /^(BUTTON|A)$/.test(active.tagName) && (ev.key === ' ' || ev.key === 'Enter');
    if (ev.key === 'Escape') {
      if ($('#searchOverlay').classList.contains('open')) closeSearch();
      else if ($('#feedModal').classList.contains('open')) closeFeedModal();
      else if ($('#uploadModal').classList.contains('open')) closeUpload();
      else if ($('#editModal') && $('#editModal').classList.contains('open')) $('#editModal').classList.remove('open');
      else if ($('#connModal') && $('#connModal').classList.contains('open')) $('#connModal').classList.remove('open');
      else if ($('#shortcutsModal').classList.contains('open')) $('#shortcutsModal').classList.remove('open');
      else { closeComments(); $('#notifPanel').classList.remove('open'); }
      return;
    }
    if (typing || activatingControl) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); openSearch(); return; }
    if (ev.key === '/') { ev.preventDefault(); openSearch(); return; }
    if (ev.key === '?') { $('#shortcutsModal').classList.add('open'); return; }
    const inModal = $('#feedModal').classList.contains('open');
    const container = inModal ? $('#fmScroll') : $('#feedScroll');
    const feedVisible = inModal || state.view === 'feed';
    if (!feedVisible || !container) return;
    if (ev.key === 'ArrowDown' || ev.key === 'j') { ev.preventDefault(); container.scrollBy({ top: container.clientHeight, behavior: 'smooth' }); }
    else if (ev.key === 'ArrowUp' || ev.key === 'k') { ev.preventDefault(); container.scrollBy({ top: -container.clientHeight, behavior: 'smooth' }); }
    else if (ev.key === ' ') { ev.preventDefault(); if (container._active) togglePlay(container._active); }
    else if (ev.key === 'm') toggleMute();
    else if (ev.key === 'l' && container._active) doLike(container._active);
    else if (ev.key === 'c' && container._active) openComments('creal', container._active._item.id);
  });

  // язык
  $$('[data-lang-toggle]').forEach(b => b.addEventListener('click', async () => {
    const next = LANG === 'ru' ? 'en' : 'ru';
    const d = await api('/api/language', { method: 'POST', body: { language: next } });
    if (d.success) location.reload();
  }));

  // навигация
  $$('.side-item[data-view], #bottomnav .bn-item[data-view]').forEach(b => b.addEventListener('click', () => {
    if (IS_PROFILE) { location.href = '/'; return; }
    showView(b.dataset.view);
  }));
  $$('.feed-tab').forEach(b => b.addEventListener('click', () => {
    $$('.feed-tab').forEach(x => x.classList.toggle('active', x === b));
    state.feedTab = b.dataset.tab;
    loadFeed(state.feedTab, { reset: true });
  }));

  // пользователь в сайдбаре
  const su = $('#sideUser');
  if (su) {
    su.querySelector('img').src = ME.avatar_url;
    su.querySelector('.su-name').innerHTML = esc(ME.display_name) + verifiedBadge(ME);
    su.querySelector('.su-handle').textContent = '@' + ME.username;
    su.href = '/user/' + ME.username;
  }
  $$('.profile-link').forEach(a => { a.href = '/user/' + ME.username; });
  updateBadge(state.unread);
}

/* ---------------- Старт ---------------- */
function init() {
  applyI18n();
  setupGlobal();
  startNotifPolling();
  (BOOT.flashes || []).forEach(f => showToast(f.message, f.category === 'error' ? 'error' : 'success'));

  if (IS_PROFILE) {
    initProfile();
    setupPosts();
    return;
  }
  setupPosts();
  setupFeedSentinel();
  attachFeedObserver($('#feedScroll'));
  const startTab = BOOT.focus_creal ? 'foryou' : state.feedTab;
  loadFeed(startTab, { reset: true, focus: BOOT.focus_creal || 0 });
  if (BOOT.view === 'discover') {
    state.discover.tag = BOOT.tag || null;
    showView('discover', { push: false });
  } else {
    showView('feed', { push: false });
  }
  // подсказка о двойном тапе один раз
  if (!localStorage.getItem('creal_tap_hint')) {
    setTimeout(() => showToast(t('double_tap_hint'), 'info'), 2500);
    localStorage.setItem('creal_tap_hint', '1');
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
