
import os
import re
import uuid
import random
import hashlib
import threading
import urllib.request
import warnings
import shutil
import tempfile
import time
from io import BytesIO
from datetime import datetime, timedelta
from functools import wraps

from flask import (Flask, render_template, request, redirect, url_for, session,
                   flash, jsonify, abort, Response, get_flashed_messages)
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import inspect as sa_inspect, text
from werkzeug.security import generate_password_hash, check_password_hash
from video_processing import process_video, InvalidVideo, VideoUnavailable
from PIL import Image, ImageOps, UnidentifiedImageError

app = Flask(__name__)

# --- КОНФИГУРАЦИЯ ---
def _secret_key():
    """Секретный ключ: из окружения или постоянный файл (не хардкодим)."""
    env = os.environ.get('SECRET_KEY')
    if env:
        return env
    os.makedirs(app.instance_path, exist_ok=True)
    path = os.path.join(app.instance_path, 'secret.key')
    if not os.path.exists(path):
        with open(path, 'w') as f:
            f.write(uuid.uuid4().hex + uuid.uuid4().hex)
    with open(path) as f:
        return f.read().strip()

app.config['SECRET_KEY'] = _secret_key()
# Демо-аккаунты и контент включаются только явно, для локального знакомства.
app.config['DEMO_MODE'] = os.environ.get('CREAL_DEMO_MODE', '0') == '1'


def _positive_config(name, default, maximum):
    value = int(os.environ.get(name, str(default)))
    if not 1 <= value <= maximum:
        raise ValueError(f'{name} must be between 1 and {maximum}')
    return value


app.config['VIDEO_UPLOAD_LIMIT'] = _positive_config('CREAL_VIDEO_UPLOAD_LIMIT', 5, 1000)
app.config['VIDEO_UPLOAD_WINDOW'] = _positive_config('CREAL_VIDEO_UPLOAD_WINDOW', 600, 86400)
app.config['VIDEO_UPLOAD_SLOTS'] = _positive_config('CREAL_VIDEO_UPLOAD_SLOTS', 2, 16)
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///users.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['UPLOAD_FOLDER'] = os.path.join(app.root_path, 'static', 'uploads')
app.config['MAX_CONTENT_LENGTH'] = 50 * 1024 * 1024  # 50 МБ
app.config['SESSION_COOKIE_HTTPONLY'] = True
app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'
app.config['SESSION_PERMANENT'] = True
app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=30)

ALLOWED_VIDEO = {'mp4', 'mov', 'webm'}
ALLOWED_IMAGE = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
HASHTAG_RE = re.compile(r'#([\wа-яА-ЯёЁ]{1,30})', re.UNICODE)

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

db = SQLAlchemy(app)

# --- МОДЕЛИ ---
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password = db.Column(db.String(200), nullable=False)
    language = db.Column(db.String(10), nullable=False, default='ru')
    avatar_filename = db.Column(db.String(120), default='default.png')
    display_name = db.Column(db.String(50), default='')
    bio = db.Column(db.String(300), default='')
    verified = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class VideoUploadRate(db.Model):
    user_id = db.Column(db.Integer, db.ForeignKey('user.id', ondelete='CASCADE'), primary_key=True)
    window_start = db.Column(db.BigInteger, nullable=False)
    attempts = db.Column(db.Integer, nullable=False)


class VideoUploadSlot(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    token = db.Column(db.String(32), nullable=False, default='')
    expires_at = db.Column(db.BigInteger, nullable=False, default=0)


class Post(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(100), nullable=False)
    content = db.Column(db.Text, nullable=False)
    author = db.Column(db.String(80), nullable=False)
    category = db.Column(db.String(20), default='news')
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    likes = db.relationship('Like', backref='post', lazy=True, cascade='all, delete-orphan')


class Like(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    post_id = db.Column(db.Integer, db.ForeignKey('post.id', ondelete='CASCADE'), nullable=False)


class Creal(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    video_filename = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text, nullable=True)
    author = db.Column(db.String(80), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    views = db.Column(db.Integer, default=0)
    sound_title = db.Column(db.String(80), default='')
    likes = db.relationship('CrealLike', backref='creal', lazy=True, cascade='all, delete-orphan')


class CrealLike(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    creal_id = db.Column(db.Integer, db.ForeignKey('creal.id', ondelete='CASCADE'), nullable=False)


class Comment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    target_type = db.Column(db.String(10), nullable=False)  # 'creal' | 'post'
    target_id = db.Column(db.Integer, nullable=False)
    text = db.Column(db.String(500), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    author = db.relationship('User', lazy='joined')
    likes = db.relationship('CommentLike', backref='comment', lazy=True, cascade='all, delete-orphan')


class CommentLike(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    comment_id = db.Column(db.Integer, db.ForeignKey('comment.id', ondelete='CASCADE'), nullable=False)


class Follow(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    follower_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    following_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    __table_args__ = (db.UniqueConstraint('follower_id', 'following_id', name='uq_follow'),)


class Bookmark(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    creal_id = db.Column(db.Integer, db.ForeignKey('creal.id', ondelete='CASCADE'), nullable=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    __table_args__ = (db.UniqueConstraint('user_id', 'creal_id', name='uq_bookmark'),)


class Notification(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)   # получатель
    actor_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)  # кто вызвал
    type = db.Column(db.String(20), nullable=False)  # like_creal | like_post | comment | follow
    target_type = db.Column(db.String(10), default='')
    target_id = db.Column(db.Integer, default=0)
    snippet = db.Column(db.String(120), default='')
    is_read = db.Column(db.Boolean, default=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    actor = db.relationship('User', foreign_keys=[actor_id], lazy='joined')


with app.app_context():
    db.create_all()

    # --- ЛЁГКАЯ МИГРАЦИЯ: добавляем новые колонки в существующие таблицы ---
    def _migrate():
        insp = sa_inspect(db.engine)
        dialect = db.engine.dialect
        for table in db.metadata.sorted_tables:
            if not insp.has_table(table.name):
                continue
            existing = {c['name'] for c in insp.get_columns(table.name)}
            for col in table.columns:
                if col.name in existing:
                    continue
                coltype = col.type.compile(dialect=dialect)
                default = ''
                if str(coltype).upper().startswith(('INT', 'BOOL')):
                    default = '0'
                elif str(coltype).upper().startswith(('VARCHAR', 'TEXT', 'CHAR')):
                    default = "''"
                ddl = f'ALTER TABLE "{table.name}" ADD COLUMN "{col.name}" {coltype}'
                if default:
                    ddl += f' DEFAULT {default}'
                with db.engine.begin() as conn:
                    conn.execute(text(ddl))
    _migrate()

# --- УТИЛИТЫ ---
def current_user():
    name = session.get('username')
    if not name:
        return None
    return User.query.filter_by(username=name).first()


def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'username' not in session:
            if request.path.startswith('/api/') or request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return jsonify({'success': False, 'code': 'auth', 'message': 'Сессия истекла. Войдите снова.'}), 401
            flash('Для доступа к этой странице необходимо войти в систему.', 'error')
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated


def allowed_file(filename, kinds):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in kinds


def parse_hashtags(text_):
    if not text_:
        return []
    seen, tags = set(), []
    for m in HASHTAG_RE.finditer(text_):
        t = m.group(1).lower()
        if t not in seen:
            seen.add(t)
            tags.append(t)
    return tags


def upload_path(filename):
    return os.path.join(app.config['UPLOAD_FOLDER'], filename)


def avatar_url(user):
    if user and user.avatar_filename and user.avatar_filename != 'default.png':
        if os.path.exists(upload_path(user.avatar_filename)):
            return url_for('static', filename='uploads/' + user.avatar_filename)
    return url_for('generated_avatar', username=user.username if user else 'ghost')


@app.route('/avatar/<username>.svg')
def generated_avatar(username):
    """Детерминированный SVG-аватар в фирменной палитре (заменяет битый default.png)."""
    h = int(hashlib.md5(username.encode('utf-8')).hexdigest(), 16)
    palettes = [
        ('#001f3f', '#4cc9f0'), ('#001226', '#ffcc33'), ('#0b3d66', '#7fd8f7'),
        ('#123a5e', '#ffd97a'), ('#012a4a', '#4cc9f0'), ('#1b2a4a', '#ffcc33'),
    ]
    c1, c2 = palettes[h % len(palettes)]
    user = User.query.filter_by(username=username).first()
    base = (user.display_name or username) if user else username
    initials = ''.join(w[0] for w in re.split(r'[\s_.]+', base.strip())[:2]).upper()[:2] or 'C'
    rot = h % 360
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
<defs><linearGradient id="g" gradientTransform="rotate({rot} 0.5 0.5)">
<stop offset="0%" stop-color="{c1}"/><stop offset="100%" stop-color="{c2}"/></linearGradient></defs>
<rect width="128" height="128" rx="64" fill="url(#g)"/>
<circle cx="64" cy="64" r="60" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="3"/>
<text x="64" y="72" font-family="Inter,Arial,sans-serif" font-size="44" font-weight="700"
 fill="#f8f9fa" text-anchor="middle" dominant-baseline="middle">{initials}</text></svg>'''
    resp = Response(svg, mimetype='image/svg+xml')
    resp.headers['Cache-Control'] = 'public, max-age=3600'
    return resp


def followers_count(user):
    return Follow.query.filter_by(following_id=user.id).count()


def following_count(user):
    return Follow.query.filter_by(follower_id=user.id).count()


def is_following(viewer, user):
    if not viewer or not user or viewer.id == user.id:
        return False
    return Follow.query.filter_by(follower_id=viewer.id, following_id=user.id).first() is not None


def likes_received(user):
    posts = db.session.query(Like).join(Post, Like.post_id == Post.id).filter(Post.author == user.username).count()
    creals = db.session.query(CrealLike).join(Creal, CrealLike.creal_id == Creal.id).filter(Creal.author == user.username).count()
    return posts + creals


def user_public(user, viewer=None, full=False):
    data = {
        'username': user.username,
        'display_name': user.display_name or user.username,
        'avatar_url': avatar_url(user),
        'verified': bool(user.verified),
        'followers': followers_count(user),
        'following': following_count(user),
        'is_following': is_following(viewer, user),
        'is_self': bool(viewer and viewer.id == user.id),
    }
    if full:
        data.update({
            'bio': user.bio or '',
            'language': user.language,
            'likes_received': likes_received(user),
            'creals_count': Creal.query.filter_by(author=user.username).count(),
            'posts_count': Post.query.filter_by(author=user.username).count(),
            'joined': (user.created_at or datetime.utcnow()).isoformat() + 'Z',
        })
    return data


def comments_count(target_type, target_id):
    return Comment.query.filter_by(target_type=target_type, target_id=target_id).count()


def creal_item(c, viewer):
    author = User.query.filter_by(username=c.author).first()
    liked = bool(viewer and CrealLike.query.filter_by(user_id=viewer.id, creal_id=c.id).first())
    saved = bool(viewer and Bookmark.query.filter_by(user_id=viewer.id, creal_id=c.id).first())
    return {
        'id': c.id,
        'video_url': url_for('static', filename='uploads/' + c.video_filename),
        'video_missing': not os.path.exists(upload_path(c.video_filename)),
        'description': c.description or '',
        'hashtags': parse_hashtags(c.description),
        'sound_title': c.sound_title or '',
        'author': user_public(author, viewer) if author else {
            'username': c.author, 'display_name': c.author, 'avatar_url': url_for('generated_avatar', username=c.author),
            'verified': False, 'followers': 0, 'following': 0, 'is_following': False, 'is_self': False},
        'likes_count': CrealLike.query.filter_by(creal_id=c.id).count(),
        'comments_count': comments_count('creal', c.id),
        'views': c.views or 0,
        'is_liked': liked,
        'is_saved': saved,
        'is_owner': bool(viewer and viewer.username == c.author),
        'timestamp': (c.timestamp or datetime.utcnow()).isoformat() + 'Z',
    }


def post_item(p, viewer):
    author = User.query.filter_by(username=p.author).first()
    liked = bool(viewer and Like.query.filter_by(user_id=viewer.id, post_id=p.id).first())
    return {
        'id': p.id,
        'title': p.title,
        'content': p.content,
        'category': p.category or 'news',
        'author': user_public(author, viewer) if author else {
            'username': p.author, 'display_name': p.author, 'avatar_url': url_for('generated_avatar', username=p.author),
            'verified': False, 'followers': 0, 'following': 0, 'is_following': False, 'is_self': False},
        'likes_count': Like.query.filter_by(post_id=p.id).count(),
        'comments_count': comments_count('post', p.id),
        'is_liked': liked,
        'is_owner': bool(viewer and viewer.username == p.author),
        'timestamp': (p.timestamp or datetime.utcnow()).isoformat() + 'Z',
    }


def notify(recipient_id, actor, type_, target_type='', target_id=0, snippet=''):
    if not recipient_id or recipient_id == actor.id:
        return
    db.session.add(Notification(user_id=recipient_id, actor_id=actor.id, type=type_,
                                target_type=target_type, target_id=target_id, snippet=snippet[:120]))


def all_tags():
    counts = {}
    for (desc,) in db.session.query(Creal.description).all():
        for t in parse_hashtags(desc):
            counts[t] = counts.get(t, 0) + 1
    return counts


# --- CSRF ---
@app.before_request
def _csrf():
    # Старые сессии демо-аккаунтов с известным паролем тоже нельзя использовать
    # после переключения в обычный режим. Сами данные при этом не удаляются.
    if not app.config['DEMO_MODE'] and session.get('username') in DEMO_PASSWORDS:
        user = User.query.filter_by(username=session['username']).first()
        if user and _demo_account_uses_default(user):
            session.pop('username', None)
            session.pop('language', None)
    if 'csrf' not in session:
        session['csrf'] = uuid.uuid4().hex
    if request.method == 'POST':
        sent = request.headers.get('X-CSRF-Token') or request.form.get('csrf_token')
        if not sent or sent != session.get('csrf'):
            if request.path.startswith('/api/') or request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return jsonify({'success': False, 'message': 'Ошибка безопасности (CSRF). Обновите страницу.'}), 403
            abort(403)


@app.context_processor
def _inject():
    return {'csrf_token': lambda: session.get('csrf', ''), 'demo_mode': app.config['DEMO_MODE']}


@app.after_request
def _headers(resp):
    resp.headers['X-Content-Type-Options'] = 'nosniff'
    resp.headers['Referrer-Policy'] = 'same-origin'
    if request.path.startswith('/api/'):
        resp.headers['Cache-Control'] = 'no-store'
    return resp


# --- ДЕМО-КОНТЕНТ ---
DEMO_VIDEOS = [
    ('demo_bbb.mp4', 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_2MB.mp4'),
    ('demo_sintel.mp4', 'https://test-videos.co.uk/vids/sintel/mp4/h264/720/Sintel_720_10s_2MB.mp4'),
    ('demo_jelly.mp4', 'https://test-videos.co.uk/vids/jellyfish/mp4/h264/720/Jellyfish_720_10s_2MB.mp4'),
    ('demo_bbb2.mp4', 'https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4'),
    ('demo_sintel2.mp4', 'https://test-videos.co.uk/vids/sintel/mp4/h264/360/Sintel_360_10s_1MB.mp4'),
]

DEMO_USERS = [
    ('tegcompany_admin', 'admin123', 'Tegcompany', True, 'Официальный аккаунт Creal 🚀 Строим будущее короткого видео.'),
    ('nova', 'nova12345', 'Nova ✨', True, 'Цифровой арт и неон. Делаю интернет ярче 💫 #art'),
    ('dan_pixel', 'dan12345', 'Dan Pixel', False, 'Снимаю, монтирую, живу в кадре 🎬 #cinema'),
    ('mira', 'mira12345', 'Mira Wave', False, 'Океан, музыка и вайб 🌊 #nature'),
]

DEMO_PASSWORDS = {username: password for username, password, *_ in DEMO_USERS}


def _demo_account_uses_default(user):
    default = DEMO_PASSWORDS.get(user.username)
    return bool(default and check_password_hash(user.password, default))


def _seed_base():
    """Быстрый сид: пользователи, посты, подписки (идемпотентно)."""
    users = {}
    for username, pwd, display, verified, bio in DEMO_USERS:
        u = User.query.filter_by(username=username).first()
        if not u:
            u = User(username=username, password=generate_password_hash(pwd), language='ru',
                     display_name=display, verified=verified, bio=bio,
                     created_at=datetime.utcnow() - timedelta(days=random.randint(20, 90)))
            db.session.add(u)
            db.session.commit()
        else:
            changed = False
            if not u.display_name:
                u.display_name = display; changed = True
            if not u.bio:
                u.bio = bio; changed = True
            if verified and not u.verified:
                u.verified = True; changed = True
            if changed:
                db.session.commit()
        users[username] = u

    if Post.query.count() < 4:
        demo_posts = [
            ('Добро пожаловать в Creal! 🚀', 'Это первая тестовая запись. Платформа разработана командой Tegcompany для быстрого обмена идеями и контентом.', 'tegcompany_admin'),
            ('Обновление 2.0 🔥', 'Встречайте новый Creal: вертикальная лента видео, комментарии, подписки, уведомления, поиск и хэштеги. Листайте ленту свайпом, ставьте лайки двойным тапом!', 'tegcompany_admin'),
            ('Как снять крутой Creal 🎬', '1. Снимайте вертикально 9:16\n2. Первые 2 секунды — самое интересное\n3. Добавьте хэштеги в описание\n4. Отвечайте на комментарии — это поднимает видео в ленте «Для вас»', 'dan_pixel'),
            ('Неон и океан ✨', 'Сегодня экспериментирую с сочетанием глубокого синего и золота — фирменные цвета Creal.soon покажу результат в новом Creal!', 'nova'),
            ('Волны — лучший антистресс 🌊', 'Залипательное видео медузов уже в ленте. А что успокаивает вас? Делитесь в комментариях!', 'mira'),
        ]
        existing_titles = {p.title for p in Post.query.all()}
        for i, (title, content, author) in enumerate(demo_posts):
            if title in existing_titles:
                continue
            p = Post(title=title, content=content, author=author,
                     timestamp=datetime.utcnow() - timedelta(days=6 - i, hours=random.randint(0, 8)))
            db.session.add(p)
        db.session.commit()

    # подписки между демо-пользователями
    pairs = [('nova', 'tegcompany_admin'), ('dan_pixel', 'tegcompany_admin'), ('mira', 'tegcompany_admin'),
             ('tegcompany_admin', 'nova'), ('mira', 'nova'), ('dan_pixel', 'nova'), ('nova', 'dan_pixel'),
             ('mira', 'dan_pixel'), ('tegcompany_admin', 'mira')]
    for a, b in pairs:
        ua, ub = users.get(a), users.get(b)
        if ua and ub and not Follow.query.filter_by(follower_id=ua.id, following_id=ub.id).first():
            db.session.add(Follow(follower_id=ua.id, following_id=ub.id))
    db.session.commit()

    # лайки и комментарии к постам
    for p in Post.query.all():
        for u in users.values():
            if u.username != p.author and random.random() < 0.6:
                if not Like.query.filter_by(user_id=u.id, post_id=p.id).first():
                    db.session.add(Like(user_id=u.id, post_id=p.id))
        if comments_count('post', p.id) == 0 and p.author != 'tegcompany_admin':
            admin = users['tegcompany_admin']
            db.session.add(Comment(user_id=admin.id, target_type='post', target_id=p.id,
                                   text='Отличный пост! 🔥 Продолжай в том же духе.',
                                   timestamp=p.timestamp + timedelta(hours=2)))
            notify(users[p.author].id if p.author in users else None, admin, 'comment', 'post', p.id, 'Отличный пост! 🔥')
    db.session.commit()
    return users


def _seed_videos(users):
    """Медленный сид (в фоне): скачиваем демо-видео и наполняем ленту."""
    # убираем записи с отсутствующими файлами (например, старый sample_video.mp4)
    for c in Creal.query.all():
        if not os.path.exists(upload_path(c.video_filename)):
            Comment.query.filter_by(target_type='creal', target_id=c.id).delete()
            Bookmark.query.filter_by(creal_id=c.id).delete()
            Notification.query.filter_by(target_type='creal', target_id=c.id).delete()
            db.session.delete(c)
    db.session.commit()

    got = []
    for fname, url in DEMO_VIDEOS:
        path = upload_path(fname)
        if os.path.exists(path) and os.path.getsize(path) > 10000:
            got.append(fname)
            continue
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=20) as r:
                data = r.read()
            if len(data) > 10000:
                with open(path, 'wb') as f:
                    f.write(data)
                got.append(fname)
        except Exception as e:
            app.logger.warning('demo video %s: %s', fname, e)

    if not got or Creal.query.count() > 0:
        return

    descs = [
        ('Первый тестовый Creal от команды разработки! Добро пожаловать в новую эру 🚀 #tegcompany #creal #innovation', 'tegcompany_admin', 'Оригинальный звук — Tegcompany'),
        ('Когда рендер наконец сошёлся ✨ Анимация — это магия #animation #art #3d', 'nova', 'Neon Dreams — Nova'),
        ('Кинематограф в каждом кадре. Обожаю этот момент 🎬 #cinema #animation #art', 'dan_pixel', 'Epic Score — Dan Pixel'),
        ('Медузы — просто гипноз 🌊 Залипайте на здоровье #nature #ocean #relax', 'mira', 'Ocean Waves — Mira Wave'),
        ('Свет, камера, кролики! Классика анимации не стареет 🐰 #animation #creal #3d', 'dan_pixel', 'Оригинальный звук — Dan Pixel'),
        ('Тизер нового проекта. Скоро будет жарко 🔥 #cinema #tegcompany #soon', 'nova', 'Dark Horizon — Nova'),
    ]
    files = [got[0], got[1 % len(got)], got[2 % len(got)], got[2 % len(got)], got[3 % len(got)], got[4 % len(got)]]
    created = []
    for i, ((desc, author, sound), fname) in enumerate(zip(descs, files)):
        c = Creal(video_filename=fname, description=desc, author=author, sound_title=sound,
                  views=random.randint(40, 1200),
                  timestamp=datetime.utcnow() - timedelta(hours=3 + i * 9, minutes=random.randint(0, 50)))
        db.session.add(c)
        db.session.commit()
        created.append(c)

    demo_comments = ['Это что-то невероятное! 🔥', 'Залипательно 😍', 'Как ты это сделал?!', 'Топ контент, подписался 👌', 'Цвета просто космос 💙💛', 'Пересматриваю третий раз подряд']
    for c in created:
        owner = User.query.filter_by(username=c.author).first()
        for u in users.values():
            if u.username != c.author and random.random() < 0.65:
                if not CrealLike.query.filter_by(user_id=u.id, creal_id=c.id).first():
                    db.session.add(CrealLike(user_id=u.id, creal_id=c.id))
                    notify(owner.id if owner else None, u, 'like_creal', 'creal', c.id, c.description or '')
        for u in random.sample(list(users.values()), k=min(2, len(users))):
            if u.username != c.author:
                txt = random.choice(demo_comments)
                db.session.add(Comment(user_id=u.id, target_type='creal', target_id=c.id, text=txt,
                                       timestamp=c.timestamp + timedelta(hours=1)))
                notify(owner.id if owner else None, u, 'comment', 'creal', c.id, txt)
        if owner and random.random() < 0.5:
            admin = users.get('tegcompany_admin')
            if admin and admin.id != owner.id:
                db.session.add(Bookmark(user_id=admin.id, creal_id=c.id))
    for a, b in [('nova', 'tegcompany_admin'), ('mira', 'tegcompany_admin'), ('dan_pixel', 'nova')]:
        ua, ub = users.get(a), users.get(b)
        if ua and ub:
            notify(ub.id, ua, 'follow')
    db.session.commit()
    app.logger.info('Demo content ready: %s creals', len(created))


def seed_all():
    with app.app_context():
        users = _seed_base()
        _seed_videos(users)


# --- СТРАНИЦЫ ---
def _boot(page='main', **extra):
    user = current_user()
    unread = Notification.query.filter_by(user_id=user.id, is_read=False).count() if user else 0
    boot = {
        'page': page,
        'user': user_public(user, user, full=True) if user else None,
        'unread': unread,
        'flashes': [{'message': m, 'category': c} for c, m in get_flashed_messages(with_categories=True)],
    }
    boot.update(extra)
    return boot


@app.route('/')
@login_required
def home():
    return render_template('index.html', boot=_boot(view='feed'))


@app.route('/c/<int:creal_id>')
@login_required
def creal_deep(creal_id):
    db.session.get(Creal, creal_id) or abort(404)
    return render_template('index.html', boot=_boot(view='feed', focus_creal=creal_id))


@app.route('/tag/<tag>')
@login_required
def tag_deep(tag):
    return render_template('index.html', boot=_boot(view='discover', tag=tag.lower()))


@app.route('/user/<username>')
@login_required
def profile_page(username):
    viewer = current_user()
    user = User.query.filter_by(username=username).first() or abort(404)
    return render_template('profile.html', boot=_boot(page='profile', profile=user_public(user, viewer, full=True)))


# --- АУТЕНТИФИКАЦИЯ ---
@app.route('/register', methods=['GET', 'POST'])
def register():
    if 'username' in session:
        return redirect(url_for('home'))
    if request.method == 'POST':
        username = request.form.get('username', '').strip()
        password = request.form.get('password', '')
        language = request.form.get('language', 'ru')
        is_ajax = request.headers.get('X-Requested-With') == 'XMLHttpRequest'
        error = None
        if not username or not password:
            error = 'Заполните все поля!'
        elif len(username) < 3:
            error = 'Минимум 3 символа для имени!'
        elif not re.fullmatch(r'[A-Za-z0-9_.]{3,30}', username):
            error = 'Имя: только латиница, цифры, _ и . (3–30 символов)'
        elif len(password) < 6:
            error = 'Минимум 6 символов для пароля!'
        elif not app.config['DEMO_MODE'] and DEMO_PASSWORDS.get(username) == password:
            error = 'Выберите другой пароль: этот пароль используется для демонстрации.'
        elif User.query.filter_by(username=username).first():
            error = 'Имя занято!'
        else:
            db.session.add(User(username=username, password=generate_password_hash(password),
                                language=language if language in ('ru', 'en') else 'ru',
                                display_name=username))
            db.session.commit()
            session['username'] = username
            session['language'] = language
            if is_ajax:
                return jsonify({'success': True, 'message': 'Успешно!', 'redirect_url': url_for('home')})
            return redirect(url_for('home'))
        if is_ajax:
            return jsonify({'success': False, 'message': error})
        return render_template('register.html', error=error)
    return render_template('register.html', error=None)


@app.route('/login', methods=['GET', 'POST'])
def login():
    if 'username' in session:
        return redirect(url_for('home'))
    if request.method == 'POST':
        user = User.query.filter_by(username=request.form.get('username', '').strip()).first()
        is_ajax = request.headers.get('X-Requested-With') == 'XMLHttpRequest'
        if (user and check_password_hash(user.password, request.form.get('password', ''))
                and (app.config['DEMO_MODE'] or not _demo_account_uses_default(user))):
            session['username'] = user.username
            session['language'] = user.language
            if is_ajax:
                return jsonify({'success': True, 'message': 'Добро пожаловать!', 'redirect_url': url_for('home')})
            return redirect(url_for('home'))
        error = 'Неверный логин или пароль!'
        if is_ajax:
            return jsonify({'success': False, 'message': error})
        return render_template('login.html', error=error)
    return render_template('login.html', error=None)


@app.route('/logout', methods=['POST'])
def logout():
    session.clear()
    return redirect(url_for('login'))


# --- API: ЛЕНТА CREALS ---
@app.route('/api/creals')
@login_required
def api_creals():
    viewer = current_user()
    tab = request.args.get('tab', 'foryou')
    offset = max(0, request.args.get('offset', 0, type=int))
    limit = min(20, request.args.get('limit', 8, type=int))
    focus = request.args.get('focus', 0, type=int)

    q = Creal.query
    if tab == 'following':
        ids = [f.following_id for f in Follow.query.filter_by(follower_id=viewer.id).all()]
        names = [u.username for u in User.query.filter(User.id.in_(ids)).all()] if ids else []
        q = q.filter(Creal.author.in_(names)) if names else q.filter(db.false())
        items_all = q.order_by(Creal.timestamp.desc()).all()
    elif tab.startswith('user:'):
        items_all = q.filter_by(author=tab[5:]).order_by(Creal.timestamp.desc()).all()
    elif tab.startswith('tag:'):
        tag = tab[4:].lower()
        items_all = [c for c in q.order_by(Creal.timestamp.desc()).all() if tag in parse_hashtags(c.description)]
    elif tab == 'saved':
        ids = [b.creal_id for b in Bookmark.query.filter_by(user_id=viewer.id).order_by(Bookmark.timestamp.desc()).all()]
        by_id = {c.id: c for c in Creal.query.filter(Creal.id.in_(ids)).all()} if ids else {}
        items_all = [by_id[i] for i in ids if i in by_id]
    elif tab == 'liked':
        ids = [l.creal_id for l in CrealLike.query.filter_by(user_id=viewer.id).all()]
        items_all = [c for c in Creal.query.filter(Creal.id.in_(ids)).order_by(Creal.timestamp.desc()).all()] if ids else []
    else:  # foryou — ранжирование
        followed = {f.following_id for f in Follow.query.filter_by(follower_id=viewer.id).all()}
        liked_tags = set()
        liked_ids = [l.creal_id for l in CrealLike.query.filter_by(user_id=viewer.id).all()]
        for c in Creal.query.filter(Creal.id.in_(liked_ids)).all() if liked_ids else []:
            liked_tags.update(parse_hashtags(c.description))
        now = datetime.utcnow()

        def score(c):
            age_h = max(0.5, (now - (c.timestamp or now)).total_seconds() / 3600)
            likes = CrealLike.query.filter_by(creal_id=c.id).count()
            comms = comments_count('creal', c.id)
            s = (likes * 4 + comms * 3 + (c.views or 0) * 0.15 + 1) / ((age_h + 6) ** 1.15)
            author = User.query.filter_by(username=c.author).first()
            if author and author.id in followed:
                s *= 1.6
            if liked_tags & set(parse_hashtags(c.description)):
                s *= 1.3
            if c.author == viewer.username:
                s *= 0.9
            return s
        items_all = sorted(q.all(), key=score, reverse=True)

    total = len(items_all)
    page = items_all[offset:offset + limit]
    result = [creal_item(c, viewer) for c in page]
    if focus and offset == 0:
        fc = db.session.get(Creal, focus)
        if fc:
            fi = creal_item(fc, viewer)
            result = [fi] + [r for r in result if r['id'] != focus]
    return jsonify({'success': True, 'items': result, 'total': total, 'offset': offset,
                    'has_more': offset + limit < total})


@app.route('/api/creal/<int:creal_id>/view', methods=['POST'])
@login_required
def api_view(creal_id):
    c = db.session.get(Creal, creal_id) or abort(404)
    seen = session.get('viewed', [])
    if creal_id not in seen:
        c.views = (c.views or 0) + 1
        db.session.commit()
        seen.append(creal_id)
        session['viewed'] = seen[-500:]
    return jsonify({'success': True, 'views': c.views})


@app.route('/like_creal/<int:creal_id>', methods=['POST'])
@login_required
def like_creal(creal_id):
    c = db.session.get(Creal, creal_id) or abort(404)
    user = current_user()
    existing = CrealLike.query.filter_by(user_id=user.id, creal_id=creal_id).first()
    if existing:
        db.session.delete(existing)
        is_liked = False
    else:
        db.session.add(CrealLike(user_id=user.id, creal_id=creal_id))
        owner = User.query.filter_by(username=c.author).first()
        if owner:
            notify(owner.id, user, 'like_creal', 'creal', c.id, c.description or '')
        is_liked = True
    db.session.commit()
    return jsonify({'success': True, 'likes_count': CrealLike.query.filter_by(creal_id=creal_id).count(), 'is_liked': is_liked})


@app.route('/api/creal/<int:creal_id>/bookmark', methods=['POST'])
@login_required
def api_bookmark(creal_id):
    db.session.get(Creal, creal_id) or abort(404)
    user = current_user()
    existing = Bookmark.query.filter_by(user_id=user.id, creal_id=creal_id).first()
    if existing:
        db.session.delete(existing)
        saved = False
    else:
        db.session.add(Bookmark(user_id=user.id, creal_id=creal_id))
        saved = True
    db.session.commit()
    return jsonify({'success': True, 'is_saved': saved})


@app.route('/api/creal/<int:creal_id>/delete', methods=['POST'])
@login_required
def api_delete_creal(creal_id):
    c = db.session.get(Creal, creal_id) or abort(404)
    user = current_user()
    if c.author != user.username:
        return jsonify({'success': False, 'message': 'Нет прав.'}), 403
    fname = c.video_filename
    Comment.query.filter_by(target_type='creal', target_id=c.id).delete()
    Bookmark.query.filter_by(creal_id=c.id).delete()
    Notification.query.filter_by(target_type='creal', target_id=c.id).delete()
    db.session.delete(c)
    db.session.commit()
    if not Creal.query.filter_by(video_filename=fname).first():
        try:
            os.remove(upload_path(fname))
        except OSError:
            pass
    return jsonify({'success': True, 'message': 'Creal удалён.'})


class VideoUploadRejected(Exception):
    def __init__(self, code, retry_after):
        self.code = code
        self.retry_after = retry_after


def _acquire_video_upload(user_id, *, engine=None):
    """Atomically reserve one global slot and one per-user attempt across workers."""
    now = int(time.time())
    window = app.config['VIDEO_UPLOAD_WINDOW']
    start = now - now % window
    limit = app.config['VIDEO_UPLOAD_LIMIT']
    token = uuid.uuid4().hex
    # Raising inside begin() rolls the rate increment back when there is no slot.
    with (engine or db.engine).begin() as conn:
        changed = conn.execute(text("""
            INSERT INTO video_upload_rate (user_id, window_start, attempts)
            VALUES (:user_id, :start, 1)
            ON CONFLICT (user_id) DO UPDATE SET
                window_start = :start,
                attempts = CASE WHEN video_upload_rate.window_start != :start
                                THEN 1 ELSE video_upload_rate.attempts + 1 END
            WHERE video_upload_rate.window_start != :start OR video_upload_rate.attempts < :limit
            RETURNING user_id
        """), {'user_id': user_id, 'start': start, 'limit': limit}).first()
        if not changed:
            raise VideoUploadRejected('rate', max(1, start + window - now))
        for slot in range(1, app.config['VIDEO_UPLOAD_SLOTS'] + 1):
            conn.execute(text("""
                INSERT INTO video_upload_slot (id, token, expires_at) VALUES (:id, '', 0)
                ON CONFLICT (id) DO NOTHING
            """), {'id': slot})
            reserved = conn.execute(text("""
                UPDATE video_upload_slot SET token = :token, expires_at = :expires
                WHERE id = :id AND expires_at <= :now
            """), {'id': slot, 'token': token, 'expires': now + 600, 'now': now})
            if reserved.rowcount == 1:
                return token
        raise VideoUploadRejected('busy', 15)


def _release_video_upload(token, *, engine=None):
    with (engine or db.engine).begin() as conn:
        conn.execute(text("""
            UPDATE video_upload_slot SET token = '', expires_at = 0 WHERE token = :token
        """), {'token': token})


def limit_video_upload(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        user = current_user()
        if not user:
            return jsonify({'success': False, 'code': 'auth', 'message': 'Сессия истекла. Войдите снова.'}), 401
        try:
            token = _acquire_video_upload(user.id)
        except VideoUploadRejected as exc:
            message = ('Слишком много попыток загрузки. Попробуйте позже.' if exc.code == 'rate' else
                       'Сервер обрабатывает другие видео. Попробуйте позже.')
            response = jsonify({'success': False, 'code': exc.code, 'message': message})
            response.status_code = 429 if exc.code == 'rate' else 503
            response.headers['Retry-After'] = str(exc.retry_after)
            return response
        try:
            return f(*args, **kwargs)
        finally:
            _release_video_upload(token)
    return decorated


@app.route('/upload_creal', methods=['POST'])
@login_required
@limit_video_upload
def upload_creal():
    if 'video' not in request.files:
        return jsonify({'success': False, 'message': 'Видео не выбрано.'})
    file = request.files['video']
    desc = request.form.get('description', '').strip()[:500]
    sound = request.form.get('sound_title', '').strip()[:80]
    if file and file.filename and allowed_file(file.filename, ALLOWED_VIDEO):
        ext = file.filename.rsplit('.', 1)[1].lower()
        unique_filename = f'creal_{uuid.uuid4().hex}.mp4'
        destination = upload_path(unique_filename)
        try:
            # Исходник никогда не помещается в публичный каталог.
            with tempfile.TemporaryDirectory(prefix='creal-video-') as workdir:
                source = os.path.join(workdir, 'input.' + ext)
                file.save(source)
                if os.path.getsize(source) == 0:
                    raise InvalidVideo('Empty video')
                processed = process_video(workdir, ext)
                # Файл после перекодирования публикуется под случайным именем.
                shutil.copyfile(processed, destination)
            user = current_user()
            c = Creal(video_filename=unique_filename, description=desc, author=user.username,
                      sound_title=sound or f'Оригинальный звук — {user.display_name or user.username}')
            db.session.add(c)
            db.session.commit()
        except (InvalidVideo, VideoUnavailable) as exc:
            status = 503 if isinstance(exc, VideoUnavailable) else 400
            message = ('Обработка видео временно недоступна. Попробуйте позже.' if status == 503 else
                       'Не удалось обработать видео. Проверьте формат, длительность (до 3 минут) и размеры.')
            return jsonify({'success': False, 'message': message}), status
        except Exception:
            db.session.rollback()
            try:
                os.remove(destination)
            except OSError:
                pass
            raise
        return jsonify({'success': True, 'message': 'Creal успешно опубликован!', 'creal': creal_item(c, user)})
    return jsonify({'success': False, 'message': 'Ошибка загрузки. Разрешены только MP4, MOV, WEBM (до 50 МБ).'})


# --- API: КОММЕНТАРИИ ---
def _comment_item(c, viewer):
    return {
        'id': c.id,
        'text': c.text,
        'author': user_public(c.author, viewer) if c.author else None,
        'likes_count': CommentLike.query.filter_by(comment_id=c.id).count(),
        'is_liked': bool(viewer and CommentLike.query.filter_by(user_id=viewer.id, comment_id=c.id).first()),
        'can_delete': bool(viewer and (c.user_id == viewer.id)),
        'timestamp': (c.timestamp or datetime.utcnow()).isoformat() + 'Z',
    }


@app.route('/api/comments/<target_type>/<int:target_id>', methods=['GET', 'POST'])
@login_required
def api_comments(target_type, target_id):
    if target_type not in ('creal', 'post'):
        abort(404)
    viewer = current_user()
    if target_type == 'creal':
        target = db.session.get(Creal, target_id) or abort(404)
        owner_name = target.author
    else:
        target = db.session.get(Post, target_id) or abort(404)
        owner_name = target.author

    if request.method == 'POST':
        data = request.get_json(silent=True) or request.form
        txt = (data.get('text') or '').strip()
        if not txt:
            return jsonify({'success': False, 'message': 'Комментарий пустой.'})
        if len(txt) > 500:
            return jsonify({'success': False, 'message': 'Максимум 500 символов.'})
        c = Comment(user_id=viewer.id, target_type=target_type, target_id=target_id, text=txt)
        db.session.add(c)
        owner = User.query.filter_by(username=owner_name).first()
        if owner:
            notify(owner.id, viewer, 'comment', target_type, target_id, txt)
        db.session.commit()
        return jsonify({'success': True, 'comment': _comment_item(c, viewer),
                        'comments_count': comments_count(target_type, target_id)})

    comments = Comment.query.filter_by(target_type=target_type, target_id=target_id)\
        .order_by(Comment.timestamp.desc()).limit(200).all()
    return jsonify({'success': True, 'comments': [_comment_item(c, viewer) for c in comments],
                    'comments_count': len(comments)})


@app.route('/api/comment/<int:comment_id>/delete', methods=['POST'])
@login_required
def api_delete_comment(comment_id):
    c = db.session.get(Comment, comment_id) or abort(404)
    viewer = current_user()
    target_owner = db.session.get(Creal, c.target_id) if c.target_type == 'creal' else db.session.get(Post, c.target_id)
    if target_owner:
        allowed = c.user_id == viewer.id or target_owner.author == viewer.username
    else:
        allowed = c.user_id == viewer.id
    if not allowed:
        return jsonify({'success': False, 'message': 'Нет прав.'}), 403
    tt, ti = c.target_type, c.target_id
    db.session.delete(c)
    db.session.commit()
    return jsonify({'success': True, 'comments_count': comments_count(tt, ti)})


@app.route('/api/comment/<int:comment_id>/like', methods=['POST'])
@login_required
def api_like_comment(comment_id):
    db.session.get(Comment, comment_id) or abort(404)
    viewer = current_user()
    existing = CommentLike.query.filter_by(user_id=viewer.id, comment_id=comment_id).first()
    if existing:
        db.session.delete(existing)
        liked = False
    else:
        db.session.add(CommentLike(user_id=viewer.id, comment_id=comment_id))
        liked = True
    db.session.commit()
    return jsonify({'success': True, 'is_liked': liked,
                    'likes_count': CommentLike.query.filter_by(comment_id=comment_id).count()})


# --- API: ПОДПИСКИ ---
@app.route('/api/follow/<username>', methods=['POST'])
@login_required
def api_follow(username):
    target = User.query.filter_by(username=username).first() or abort(404)
    viewer = current_user()
    if target.id == viewer.id:
        return jsonify({'success': False, 'message': 'Нельзя подписаться на себя.'})
    existing = Follow.query.filter_by(follower_id=viewer.id, following_id=target.id).first()
    if existing:
        db.session.delete(existing)
        following = False
    else:
        db.session.add(Follow(follower_id=viewer.id, following_id=target.id))
        notify(target.id, viewer, 'follow')
        following = True
    db.session.commit()
    return jsonify({'success': True, 'is_following': following, 'followers': followers_count(target)})


@app.route('/api/user/<username>/connections')
@login_required
def api_connections(username):
    user = User.query.filter_by(username=username).first() or abort(404)
    viewer = current_user()
    kind = request.args.get('type', 'followers')
    if kind == 'followers':
        ids = [f.follower_id for f in Follow.query.filter_by(following_id=user.id).all()]
    else:
        ids = [f.following_id for f in Follow.query.filter_by(follower_id=user.id).all()]
    users = User.query.filter(User.id.in_(ids)).all() if ids else []
    return jsonify({'success': True, 'users': [user_public(u, viewer) for u in users]})


# --- API: ПРОФИЛЬ ---
@app.route('/api/user/<username>')
@login_required
def api_user(username):
    user = User.query.filter_by(username=username).first() or abort(404)
    return jsonify({'success': True, 'user': user_public(user, current_user(), full=True)})


@app.route('/api/profile/edit', methods=['POST'])
@login_required
def api_edit_profile():
    user = current_user()
    data = request.get_json(silent=True) or request.form
    display = (data.get('display_name') or '').strip()[:50]
    bio = (data.get('bio') or '').strip()[:300]
    language = data.get('language')
    if display:
        user.display_name = display
    user.bio = bio
    if language in ('ru', 'en'):
        user.language = language
        session['language'] = language
    db.session.commit()
    return jsonify({'success': True, 'message': 'Профиль обновлён!', 'user': user_public(user, user, full=True)})


@app.route('/api/language', methods=['POST'])
@login_required
def api_language():
    lang = (request.get_json(silent=True) or {}).get('language')
    if lang not in ('ru', 'en'):
        return jsonify({'success': False, 'message': 'Bad language'})
    user = current_user()
    user.language = lang
    session['language'] = lang
    db.session.commit()
    return jsonify({'success': True, 'language': lang})


@app.route('/upload_avatar', methods=['POST'])
@login_required
def upload_avatar():
    if 'file' not in request.files:
        return jsonify({'success': False, 'message': 'Файл не выбран.'})
    file = request.files['file']
    if not file or file.filename == '':
        return jsonify({'success': False, 'message': 'Файл не выбран.'})
    if allowed_file(file.filename, ALLOWED_IMAGE):
        file.stream.seek(0, os.SEEK_END)
        size = file.stream.tell()
        file.stream.seek(0)
        if size > 8 * 1024 * 1024:
            return jsonify({'success': False, 'message': 'Аватар до 8 МБ, пожалуйста.'})
        if size == 0:
            return jsonify({'success': False, 'message': 'Файл изображения пуст.'})
        extension = file.filename.rsplit('.', 1)[1].lower()
        formats = {'png': 'PNG', 'jpg': 'JPEG', 'jpeg': 'JPEG', 'gif': 'GIF', 'webp': 'WEBP'}
        try:
            # Проверяем настоящий формат и декодируем первый кадр. Повторная запись
            # удаляет посторонние данные и метаданные из публичного файла.
            with warnings.catch_warnings():
                warnings.simplefilter('error', Image.DecompressionBombWarning)
                with Image.open(file.stream) as image:
                    if image.format != formats[extension]:
                        raise ValueError('image format does not match extension')
                    if image.width > 4096 or image.height > 4096 or image.width * image.height > 16_000_000:
                        raise ValueError('image dimensions too large')
                    image.verify()
                file.stream.seek(0)
                with Image.open(file.stream) as image:
                    image.seek(0)
                    avatar = ImageOps.exif_transpose(image).convert('RGBA')
                    data = BytesIO()
                    avatar.save(data, format='PNG')
        except (UnidentifiedImageError, OSError, ValueError, SyntaxError,
                Image.DecompressionBombWarning, Image.DecompressionBombError):
            return jsonify({'success': False, 'message': 'Некорректное изображение или слишком большие размеры (максимум 4096 × 4096 и 16 Мп).'}), 400
        unique_filename = f'avatar_{uuid.uuid4().hex}.png'
        path = upload_path(unique_filename)
        user = current_user()
        old = user.avatar_filename
        try:
            with open(path, 'wb') as output:
                output.write(data.getvalue())
            user.avatar_filename = unique_filename
            db.session.commit()
        except Exception:
            db.session.rollback()
            try:
                os.remove(path)
            except OSError:
                pass
            raise
        if old and old != 'default.png' and not User.query.filter_by(avatar_filename=old).first():
            try:
                os.remove(upload_path(old))
            except OSError:
                pass
        return jsonify({'success': True, 'message': 'Аватар обновлен!',
                        'avatar_url': url_for('static', filename=f'uploads/{unique_filename}')})
    return jsonify({'success': False, 'message': 'Недопустимый формат изображения.'})


# --- API: ПОСТЫ ---
@app.route('/api/posts')
@login_required
def api_posts():
    viewer = current_user()
    offset = max(0, request.args.get('offset', 0, type=int))
    limit = min(20, request.args.get('limit', 10, type=int))
    author = request.args.get('author')
    q = Post.query
    if author:
        q = q.filter_by(author=author)
    total = q.count()
    posts = q.order_by(Post.timestamp.desc()).offset(offset).limit(limit).all()
    return jsonify({'success': True, 'items': [post_item(p, viewer) for p in posts],
                    'total': total, 'has_more': offset + limit < total})


@app.route('/add_post', methods=['POST'])
@login_required
def add_post():
    title = request.form.get('title', '').strip()[:100]
    content = request.form.get('content', '').strip()[:5000]
    if title and content:
        user = current_user()
        p = Post(title=title, content=content, author=user.username)
        db.session.add(p)
        db.session.commit()
        return jsonify({'success': True, 'message': 'Пост опубликован!', 'post': post_item(p, user)})
    return jsonify({'success': False, 'message': 'Заполните все поля.'})


@app.route('/api/post/<int:post_id>/edit', methods=['POST'])
@login_required
def api_edit_post(post_id):
    p = db.session.get(Post, post_id) or abort(404)
    user = current_user()
    if p.author != user.username:
        return jsonify({'success': False, 'message': 'Нет прав.'}), 403
    data = request.get_json(silent=True) or request.form
    title = (data.get('title') or '').strip()[:100]
    content = (data.get('content') or '').strip()[:5000]
    if not title or not content:
        return jsonify({'success': False, 'message': 'Заполните все поля.'})
    p.title, p.content = title, content
    db.session.commit()
    return jsonify({'success': True, 'message': 'Пост обновлён.', 'post': post_item(p, user)})


@app.route('/like_post/<int:post_id>', methods=['POST'])
@login_required
def like_post(post_id):
    p = db.session.get(Post, post_id) or abort(404)
    user = current_user()
    existing = Like.query.filter_by(user_id=user.id, post_id=post_id).first()
    if existing:
        db.session.delete(existing)
        is_liked = False
    else:
        db.session.add(Like(user_id=user.id, post_id=post_id))
        owner = User.query.filter_by(username=p.author).first()
        if owner:
            notify(owner.id, user, 'like_post', 'post', p.id, p.title)
        is_liked = True
    db.session.commit()
    return jsonify({'success': True, 'likes_count': Like.query.filter_by(post_id=post_id).count(), 'is_liked': is_liked})


@app.route('/delete_post/<int:post_id>', methods=['POST'])
@login_required
def delete_post(post_id):
    p = db.session.get(Post, post_id) or abort(404)
    if p.author == session['username']:
        Comment.query.filter_by(target_type='post', target_id=p.id).delete()
        Notification.query.filter_by(target_type='post', target_id=p.id).delete()
        db.session.delete(p)
        db.session.commit()
        return jsonify({'success': True, 'message': 'Пост удален.', 'post_id': post_id})
    return jsonify({'success': False, 'message': 'Нет прав.'}), 403


# --- API: УВЕДОМЛЕНИЯ ---
@app.route('/api/notifications')
@login_required
def api_notifications():
    viewer = current_user()
    notifs = Notification.query.filter_by(user_id=viewer.id)\
        .order_by(Notification.timestamp.desc()).limit(50).all()
    items = []
    for n in notifs:
        if not n.actor:
            continue
        items.append({
            'id': n.id, 'type': n.type,
            'actor': user_public(n.actor, viewer),
            'target_type': n.target_type, 'target_id': n.target_id,
            'snippet': n.snippet or '', 'is_read': bool(n.is_read),
            'timestamp': (n.timestamp or datetime.utcnow()).isoformat() + 'Z',
        })
    unread = Notification.query.filter_by(user_id=viewer.id, is_read=False).count()
    return jsonify({'success': True, 'items': items, 'unread': unread})


@app.route('/api/notifications/read', methods=['POST'])
@login_required
def api_notifications_read():
    viewer = current_user()
    Notification.query.filter_by(user_id=viewer.id, is_read=False).update({'is_read': True})
    db.session.commit()
    return jsonify({'success': True})


@app.route('/api/unread')
@login_required
def api_unread():
    viewer = current_user()
    return jsonify({'success': True, 'unread': Notification.query.filter_by(user_id=viewer.id, is_read=False).count()})


# --- API: ПОИСК И ТРЕНДЫ ---
@app.route('/api/search')
@login_required
def api_search():
    viewer = current_user()
    q = request.args.get('q', '').strip()
    if len(q) < 1:
        return jsonify({'success': True, 'users': [], 'tags': [], 'posts': []})
    like = f'%{q}%'
    users = User.query.filter(db.or_(User.username.ilike(like), User.display_name.ilike(like))).limit(6).all()
    tag_counts = all_tags()
    needle = q.lower().lstrip('#')
    tags = [{'tag': t, 'count': c} for t, c in sorted(tag_counts.items(), key=lambda x: -x[1]) if needle in t][:6]
    posts = Post.query.filter(db.or_(Post.title.ilike(like), Post.content.ilike(like)))\
        .order_by(Post.timestamp.desc()).limit(6).all()
    return jsonify({'success': True,
                    'users': [user_public(u, viewer) for u in users],
                    'tags': tags,
                    'posts': [post_item(p, viewer) for p in posts]})


@app.route('/api/trending')
@login_required
def api_trending():
    viewer = current_user()
    counts = all_tags()
    tags = []
    for t, c in sorted(counts.items(), key=lambda x: -x[1])[:12]:
        sample = next((cr for cr in Creal.query.order_by(Creal.timestamp.desc()).all()
                       if t in parse_hashtags(cr.description)), None)
        views = sum(cr.views or 0 for cr in Creal.query.all() if t in parse_hashtags(cr.description))
        tags.append({'tag': t, 'count': c, 'views': views, 'sample_id': sample.id if sample else None})
    users = [u for u in User.query.all() if u.id != viewer.id]
    users.sort(key=lambda u: followers_count(u) * 3 + likes_received(u), reverse=True)
    creators = [user_public(u, viewer) for u in users[:8]]
    grid = [creal_item(c, viewer) for c in Creal.query.order_by(Creal.views.desc()).limit(24).all()]
    return jsonify({'success': True, 'tags': tags, 'creators': creators, 'grid': grid})


# --- ОШИБКИ ---
@app.errorhandler(404)
def err404(e):
    if request.path.startswith('/api/') or request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return jsonify({'success': False, 'message': 'Не найдено.'}), 404
    return render_template('404.html'), 404


@app.errorhandler(413)
def err413(e):
    return jsonify({'success': False, 'message': 'Файл слишком большой. Максимум 50 МБ.'}), 413


@app.errorhandler(403)
def err403(e):
    if request.path.startswith('/api/') or request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return jsonify({'success': False, 'message': 'Доступ запрещён.'}), 403
    return render_template('404.html'), 403


# --- ЗАПУСК ---
if app.config['DEMO_MODE']:
    _seed_thread = threading.Thread(target=seed_all, daemon=True)
    _seed_thread.start()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=False)
