"""Server-side avatar upload validation (isolated database and upload directory)."""
import io
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

os.environ['DATABASE_URL'] = 'sqlite://'
os.environ['SECRET_KEY'] = 'test-only-secret'
os.environ['CREAL_DEMO_MODE'] = '0'
with patch('threading.Thread.start'):
    import app as creal
from PIL import Image, PngImagePlugin
from werkzeug.security import generate_password_hash


def image_bytes(fmt='PNG', size=(8, 8), metadata=False):
    data = io.BytesIO()
    image = Image.new('RGB', size, 'red')
    options = {}
    if metadata:
        info = PngImagePlugin.PngInfo()
        info.add_text('private', 'secret metadata')
        options['pnginfo'] = info
    image.save(data, format=fmt, **options)
    return data.getvalue()


class AvatarUploadTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.app = creal.app
        self.previous = self.app.config['UPLOAD_FOLDER']
        self.app.config.update(TESTING=True, DEMO_MODE=False, UPLOAD_FOLDER=self.tmp.name)
        self.context = self.app.app_context()
        self.context.push()
        creal.db.drop_all()
        creal.db.create_all()
        creal.db.session.add(creal.User(username='tester', password=generate_password_hash('testpassword')))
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

    def upload(self, name, content):
        return self.client.post('/upload_avatar', data={'file': (io.BytesIO(content), name)},
                                headers={'X-CSRF-Token': 'test-csrf', 'X-Requested-With': 'XMLHttpRequest'})

    def test_valid_image_is_reencoded_without_metadata_or_appended_data(self):
        response = self.upload('image.png', image_bytes(metadata=True) + b'appended content')
        self.assertTrue(response.json['success'])
        user = creal.User.query.filter_by(username='tester').first()
        saved = Path(self.tmp.name, user.avatar_filename)
        self.assertTrue(saved.name.endswith('.png'))
        self.assertNotIn(b'appended content', saved.read_bytes())
        with Image.open(saved) as image:
            self.assertEqual(image.format, 'PNG')
            self.assertNotIn('private', image.info)

    def test_fake_mismatched_empty_and_truncated_images_are_rejected(self):
        for filename, data in [('fake.png', b'<script>no</script>'), ('wrong.jpg', image_bytes()),
                               ('empty.png', b''), ('truncated.png', image_bytes()[:20])]:
            with self.subTest(filename=filename):
                response = self.upload(filename, data)
                self.assertFalse(response.json['success'])
        self.assertEqual(list(Path(self.tmp.name).iterdir()), [])
        self.assertIn(creal.User.query.filter_by(username='tester').first().avatar_filename, (None, 'default.png'))

    def test_large_dimensions_and_oversized_files_are_rejected(self):
        for content in [image_bytes(size=(4097, 2)), b'x' * (8 * 1024 * 1024 + 1)]:
            response = self.upload('too-big.png', content)
            self.assertFalse(response.json['success'])
        self.assertEqual(list(Path(self.tmp.name).iterdir()), [])

    def test_replacing_image_removes_old_file_after_success(self):
        self.assertTrue(self.upload('first.png', image_bytes()).json['success'])
        old = creal.User.query.filter_by(username='tester').first().avatar_filename
        self.assertTrue(self.upload('second.jpg', image_bytes(fmt='JPEG')).json['success'])
        self.assertFalse(Path(self.tmp.name, old).exists())
        self.assertEqual(len(list(Path(self.tmp.name).iterdir())), 1)

    def test_database_failure_removes_new_file(self):
        with patch.object(creal.db.session, 'commit', side_effect=RuntimeError('db failure')):
            with self.assertRaises(RuntimeError):
                self.upload('image.png', image_bytes())
        self.assertEqual(list(Path(self.tmp.name).iterdir()), [])


if __name__ == '__main__':
    unittest.main()
