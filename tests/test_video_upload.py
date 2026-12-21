"""Upload endpoint: never expose the input and clean up on failure."""
import io
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

os.environ['DATABASE_URL'] = 'sqlite://'
os.environ['SECRET_KEY'] = 'test-only-secret'
os.environ['CREAL_DEMO_MODE'] = '0'
with patch('threading.Thread.start'):
    import app as creal


class VideoUploadTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = creal.app
        self.previous = self.app.config['UPLOAD_FOLDER']
        self.app.config.update(TESTING=True, DEMO_MODE=False, UPLOAD_FOLDER=self.tmp.name)
        self.context = self.app.app_context()
        self.context.push()
        creal.db.drop_all()
        creal.db.create_all()
        creal.db.session.add(creal.User(username='tester', password='unused'))
        creal.db.session.commit()
        self.client = self.app.test_client()
        with self.client.session_transaction() as session:
            session['username'] = 'tester'
            session['csrf'] = 'test-csrf'

    def tearDown(self):
        creal.db.session.remove()
        creal.db.drop_all()
        self.context.pop()
        self.app.config['UPLOAD_FOLDER'] = self.previous
        self.tmp.cleanup()

    def upload(self, content=b'original', filename='clip.webm'):
        return self.client.post('/upload_creal', data={'video': (io.BytesIO(content), filename)},
                                headers={'X-CSRF-Token': 'test-csrf', 'X-Requested-With': 'XMLHttpRequest'})

    @unittest.skipUnless(os.environ.get('CREAL_RUN_MEDIA_INTEGRATION') == '1',
                         'requires explicitly enabled real sandbox and media tools')
    def test_real_upload_publishes_only_converted_video(self):
        with tempfile.TemporaryDirectory() as workdir:
            source = Path(workdir, 'source.webm')
            subprocess.run(['/usr/bin/ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
                            'color=size=64x64:rate=5:color=blue', '-t', '1', '-c:v', 'libvpx',
                            '-y', str(source)], check=True, timeout=30)
            result = self.upload(source.read_bytes(), 'source.webm')
        self.assertEqual(result.status_code, 200)
        self.assertTrue(result.json['success'])
        saved = creal.Creal.query.one()
        output = Path(self.tmp.name, saved.video_filename)
        self.assertTrue(output.exists())
        self.assertTrue(output.name.endswith('.mp4'))
        self.assertEqual(len(list(Path(self.tmp.name).iterdir())), 1)

    def test_rate_limit_returns_retry_after_and_never_starts_processing(self):
        with patch.dict(self.app.config, VIDEO_UPLOAD_LIMIT=1, VIDEO_UPLOAD_WINDOW=600), \
                patch.object(creal, 'process_video', side_effect=creal.InvalidVideo('bad')) as process:
            self.assertEqual(self.upload().status_code, 400)
            response = self.upload()
            self.assertEqual(response.status_code, 429)
            self.assertEqual(response.json['code'], 'rate')
            self.assertGreater(int(response.headers['Retry-After']), 0)
            self.assertEqual(process.call_count, 1)

    def test_busy_response_does_not_consume_rate_and_recovers(self):
        with patch.dict(self.app.config, VIDEO_UPLOAD_SLOTS=1):
            token = creal._acquire_video_upload(1)
            try:
                with patch.object(creal, 'process_video', side_effect=creal.InvalidVideo('bad')) as process:
                    result = self.upload()
                    self.assertEqual(result.status_code, 503)
                    self.assertEqual(result.json['code'], 'busy')
                    self.assertEqual(result.headers['Retry-After'], '15')
                    process.assert_not_called()
            finally:
                creal._release_video_upload(token)
            with patch.object(creal, 'process_video', side_effect=creal.InvalidVideo('bad')):
                self.assertEqual(self.upload().status_code, 400)

    def test_slot_is_released_after_processing_exception(self):
        with patch.dict(self.app.config, VIDEO_UPLOAD_SLOTS=1), \
                patch.object(creal, 'process_video', side_effect=RuntimeError('unexpected')):
            with self.assertRaises(RuntimeError):
                self.upload()
            token = creal._acquire_video_upload(1)
            creal._release_video_upload(token)

    def test_sandbox_unavailable_does_not_publish_input(self):
        with patch.object(creal, 'process_video', side_effect=creal.VideoUnavailable('missing')):
            result = self.upload()
        self.assertEqual(result.status_code, 503)
        self.assertEqual(creal.Creal.query.count(), 0)
        self.assertEqual(list(Path(self.tmp.name).iterdir()), [])

    def test_invalid_and_empty_files_leave_no_output(self):
        with patch.object(creal, 'process_video', side_effect=creal.InvalidVideo('bad')) as process:
            self.assertEqual(self.upload().status_code, 400)
            self.assertEqual(self.upload(b'').status_code, 400)
            self.assertEqual(process.call_count, 1)
        self.assertEqual(list(Path(self.tmp.name).iterdir()), [])

    def test_only_processed_video_is_published_and_workdir_removed(self):
        workdirs = []
        def process(workdir, ext):
            workdirs.append(workdir)
            self.assertEqual(ext, 'webm')
            self.assertEqual(Path(workdir, 'input.webm').read_bytes(), b'original')
            output = Path(workdir, 'output.mp4')
            output.write_bytes(b'processed')
            return str(output)
        with patch.object(creal, 'process_video', side_effect=process):
            result = self.upload()
        self.assertTrue(result.json['success'])
        saved = creal.Creal.query.one()
        self.assertTrue(saved.video_filename.endswith('.mp4'))
        self.assertEqual(Path(self.tmp.name, saved.video_filename).read_bytes(), b'processed')
        self.assertFalse(Path(workdirs[0]).exists())

    def test_database_failure_removes_processed_file(self):
        def process(workdir, ext):
            output = Path(workdir, 'output.mp4')
            output.write_bytes(b'processed')
            return str(output)
        with patch.object(creal, 'process_video', side_effect=process), \
                patch.object(creal.db.session, 'commit', side_effect=RuntimeError('failure')):
            with self.assertRaises(RuntimeError):
                self.upload()
        self.assertEqual(list(Path(self.tmp.name).iterdir()), [])


if __name__ == '__main__':
    unittest.main()
