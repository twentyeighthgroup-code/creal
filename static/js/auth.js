/* CREAL — аутентификация: RU/EN, AJAX, индикатор надёжности пароля */
(() => {
'use strict';
const BOOT = window.AUTH_BOOT || { page: 'login', lang: 'ru' };
const CSRF = (document.querySelector('meta[name="csrf-token"]') || {}).content || '';

const I18N = {
  ru: {
    login_title: 'С возвращением!', login_sub: 'Войдите, чтобы листать ленту Creal',
    register_title: 'Создать аккаунт', register_sub: 'Присоединяйтесь к экосистеме Creal',
    username: 'Имя пользователя', password: 'Пароль',
    username_ph: 'Ваше имя', password_ph: 'Ваш пароль', password_new_ph: 'Минимум 6 символов',
    login_btn: 'Войти', register_btn: 'Зарегистрироваться',
    no_account: 'Ещё нет аккаунта?', register_link: 'Создать аккаунт',
    have_account: 'Уже есть аккаунт?', login_link: 'Войти',
    lang_label: 'Язык интерфейса',
    demo_hint: 'Демо-доступ: <code>tegcompany_admin</code> / <code>admin123</code> — нажмите, чтобы заполнить',
    weak: 'Слабый пароль', medium: 'Неплохо', good: 'Хороший пароль', strong: 'Отличный пароль!',
    network_error: 'Ошибка сети. Попробуйте ещё раз.', wait: 'Секунду…',
  },
  en: {
    login_title: 'Welcome back!', login_sub: 'Log in to scroll your Creal feed',
    register_title: 'Create account', register_sub: 'Join the Creal ecosystem',
    username: 'Username', password: 'Password',
    username_ph: 'Your username', password_ph: 'Your password', password_new_ph: 'At least 6 characters',
    login_btn: 'Log in', register_btn: 'Sign up',
    no_account: "Don't have an account?", register_link: 'Create account',
    have_account: 'Already have an account?', login_link: 'Log in',
    lang_label: 'Interface language',
    demo_hint: 'Demo access: <code>tegcompany_admin</code> / <code>admin123</code> — click to autofill',
    weak: 'Weak password', medium: 'Not bad', good: 'Good password', strong: 'Great password!',
    network_error: 'Network error. Try again.', wait: 'One moment…',
  }
};
let LANG = BOOT.lang === 'en' ? 'en' : 'ru';
const t = k => I18N[LANG][k] || I18N.ru[k] || k;

function apply() {
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  document.querySelectorAll('[data-alang]').forEach(b => b.classList.toggle('active', b.dataset.alang === LANG));
  const sel = document.getElementById('language');
  if (sel) sel.value = LANG;
  document.documentElement.lang = LANG;
  updateStrength();
}
function setLang(l) { LANG = l; apply(); }

document.querySelectorAll('[data-alang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.alang)));
const langSel = document.getElementById('language');
if (langSel) langSel.addEventListener('change', () => setLang(langSel.value));

// показать/скрыть пароль
document.querySelectorAll('.toggle-password').forEach(btn => btn.addEventListener('click', () => {
  const inp = btn.parentElement.querySelector('input');
  const show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  btn.innerHTML = `<i class="fas ${show ? 'fa-eye-slash' : 'fa-eye'}"></i>`;
}));

// надёжность пароля
const pwd = document.getElementById('password');
const meter = document.getElementById('strengthMeter');
const label = document.getElementById('strengthLabel');
function scorePwd(v) {
  let s = 0;
  if (v.length >= 6) s++;
  if (v.length >= 10) s++;
  if (/[A-ZА-Я]/.test(v) && /[a-zа-я]/.test(v)) s++;
  if (/\d/.test(v) && /[^A-Za-zА-Яа-я0-9]/.test(v)) s++;
  return v ? Math.max(1, s) : 0;
}
function updateStrength() {
  if (!meter || !pwd) return;
  const s = scorePwd(pwd.value);
  meter.className = 'strength-meter' + (s ? ' s' + s : '');
  label.textContent = pwd.value ? [t('weak'), t('weak'), t('medium'), t('good'), t('strong')][s] : '';
}
if (pwd) pwd.addEventListener('input', updateStrength);

// демо-доступ
const demo = document.getElementById('demoHint');
if (demo) demo.addEventListener('click', () => {
  document.getElementById('username').value = 'tegcompany_admin';
  pwd.value = 'admin123';
  pwd.dispatchEvent(new Event('input'));
  document.getElementById('username').focus();
});

// AJAX-отправка
const form = document.getElementById('authForm');
const errBox = document.getElementById('authError');
form.addEventListener('submit', async ev => {
  ev.preventDefault();
  errBox.style.display = 'none';
  const btn = form.querySelector('button[type="submit"]');
  const orig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${t('wait')}`;
  try {
    const resp = await fetch(form.action, {
      method: 'POST',
      body: new FormData(form),
      headers: { 'X-Requested-With': 'XMLHttpRequest', 'X-CSRF-Token': CSRF },
    });
    const d = await resp.json();
    if (d.success) {
      btn.innerHTML = '<i class="fas fa-check"></i> OK';
      location.href = d.redirect_url || '/';
      return;
    }
    errBox.querySelector('span').textContent = d.message || t('network_error');
    errBox.style.display = 'flex';
    errBox.style.animation = 'none'; void errBox.offsetWidth; errBox.style.animation = '';
  } catch (e) {
    errBox.querySelector('span').textContent = t('network_error');
    errBox.style.display = 'flex';
  }
  btn.disabled = false;
  btn.innerHTML = orig;
  apply();
});

apply();
})();
