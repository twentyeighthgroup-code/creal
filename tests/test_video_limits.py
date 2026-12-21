"""Cross-worker video upload rate and capacity limits."""
import os
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

os.environ['DATABASE_URL'] = 'sqlite://'
os.environ['SECRET_KEY'] = 'test-only-secret'
os.environ['CREAL_DEMO_MODE'] = '0'
with patch('threading.Thread.start'):
    import app as creal
from sqlalchemy import create_engine, text


class VideoLimitsTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.engine = create_engine('sqlite:///' + os.path.join(self.tmp.name, 'test.db'),
                                    connect_args={'timeout': 20})
        creal.db.metadata.create_all(self.engine)
        with self.engine.begin() as conn:
            for i in range(1, 13):
                conn.execute(text("INSERT INTO user (id, username, password, language) VALUES (:id, :name, 'x', 'ru')"),
                             {'id': i, 'name': f'user{i}'})
        self.config = patch.dict(creal.app.config, VIDEO_UPLOAD_LIMIT=2, VIDEO_UPLOAD_WINDOW=600,
                                 VIDEO_UPLOAD_SLOTS=2)
        self.config.start()
        self.context = creal.app.app_context()
        self.context.push()

    def tearDown(self):
        self.context.pop()
        self.config.stop()
        self.engine.dispose()
        self.tmp.cleanup()

    def acquire(self, user):
        return creal._acquire_video_upload(user, engine=self.engine)

    def release(self, token):
        creal._release_video_upload(token, engine=self.engine)

    def test_rate_limit_is_per_user_and_resets_next_window(self):
        with patch.object(creal.time, 'time', return_value=1201):
            for _ in range(2):
                self.release(self.acquire(1))
            with self.assertRaises(creal.VideoUploadRejected) as exc:
                self.acquire(1)
            self.assertEqual(exc.exception.code, 'rate')
            self.assertEqual(exc.exception.retry_after, 599)
            self.release(self.acquire(2))
        with patch.object(creal.time, 'time', return_value=1800):
            self.release(self.acquire(1))

    def test_busy_rejection_does_not_consume_attempt(self):
        first, second = self.acquire(1), self.acquire(2)
        with self.assertRaises(creal.VideoUploadRejected) as exc:
            self.acquire(3)
        self.assertEqual(exc.exception.code, 'busy')
        with self.engine.connect() as conn:
            self.assertIsNone(conn.execute(text('SELECT attempts FROM video_upload_rate WHERE user_id=3')).first())
        self.release(first)
        self.release(self.acquire(3))
        self.release(second)

    def test_expired_lease_recovers_and_old_token_cannot_release_new_lease(self):
        with patch.object(creal.time, 'time', return_value=1200):
            old = self.acquire(1)
        with patch.object(creal.time, 'time', return_value=1201):
            other = self.acquire(2)
        with patch.object(creal.time, 'time', return_value=1800):
            new = self.acquire(3)
            self.release(old)
            with self.assertRaises(creal.VideoUploadRejected):
                self.acquire(4)
            self.release(new)
            self.release(other)

    def test_simultaneous_workers_cannot_exceed_shared_capacity(self):
        barrier = threading.Barrier(8)
        def worker(user):
            with creal.app.app_context():
                barrier.wait(timeout=10)
                try:
                    return self.acquire(user)
                except creal.VideoUploadRejected as exc:
                    return exc.code
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = list(pool.map(worker, range(1, 9)))
        self.assertEqual(sum(result != 'busy' for result in results), 2)
        self.assertEqual(results.count('busy'), 6)
        for token in results:
            if token != 'busy':
                self.release(token)


if __name__ == '__main__':
    unittest.main()
