"""Demo-mode isolation and existing-account checks against an in-memory database."""
import os
import unittest
from unittest.mock import patch

# Never touch the checkout's database or secret in tests.
os.environ['DATABASE_URL'] = 'sqlite://'
os.environ['SECRET_KEY'] = 'test-only-secret'
os.environ['CREAL_DEMO_MODE'] = '0'
with patch('threading.Thread.start'):
    import app as creal

from werkzeug.security import generate_password_hash


class DemoModeTest(unittest.TestCase):
    def setUp(self):
        self.app = creal.app
        self.app.config.update(TESTING=True, DEMO_MODE=False)
        self.context = self.app.app_context()
        self.context.push()
        creal.db.drop_all()
        creal.db.create_all()
        self.client = self.app.test_client()

    def tearDown(self):
        creal.db.session.remove()
        creal.db.drop_all()
        self.context.pop()

    def add_user(self, name, password):
        user = creal.User(username=name, password=generate_password_hash(password), language='ru')
        creal.db.session.add(user)
        creal.db.session.commit()

    def post_form(self, path, **data):
        self.client.get('/login')
        with self.client.session_transaction() as sess:
            data['csrf_token'] = sess['csrf']
        return self.client.post(path, data=data, headers={'X-Requested-With': 'XMLHttpRequest'})

    def test_demo_disabled_and_hint_hidden(self):
        self.assertFalse(self.app.config['DEMO_MODE'])
        self.assertEqual(creal.User.query.count(), 0)
        self.assertNotIn(b'demoHint', self.client.get('/login').data)

    def test_existing_default_credentials_and_sessions_are_blocked(self):
        self.add_user('tegcompany_admin', 'admin123')
        result = self.post_form('/login', username='tegcompany_admin', password='admin123')
        self.assertFalse(result.json['success'])
        with self.client.session_transaction() as sess:
            sess['username'] = 'tegcompany_admin'
        result = self.client.get('/api/unread')
        self.assertEqual(result.status_code, 401)
        with self.client.session_transaction() as sess:
            self.assertNotIn('username', sess)
        self.assertIsNotNone(creal.User.query.filter_by(username='tegcompany_admin').first())

    def test_updated_password_remains_usable(self):
        self.add_user('tegcompany_admin', 'new-private-password')
        result = self.post_form('/login', username='tegcompany_admin', password='new-private-password')
        self.assertTrue(result.json['success'])
        self.assertEqual(self.client.get('/api/unread').status_code, 200)

    def test_demo_mode_allows_default_login_and_shows_hint(self):
        self.app.config['DEMO_MODE'] = True
        self.add_user('tegcompany_admin', 'admin123')
        self.assertIn(b'demoHint', self.client.get('/login').data)
        result = self.post_form('/login', username='tegcompany_admin', password='admin123')
        self.assertTrue(result.json['success'])

    def test_registration_cannot_recreate_known_demo_credentials(self):
        result = self.post_form('/register', username='nova', password='nova12345')
        self.assertFalse(result.json['success'])
        self.assertIsNone(creal.User.query.filter_by(username='nova').first())


if __name__ == '__main__':
    unittest.main()
