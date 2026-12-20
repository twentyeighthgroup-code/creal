"""Checks for static assets referenced by the shared page template."""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class StaticAssetsTest(unittest.TestCase):
    def test_shared_template_static_assets_exist_with_exact_case(self):
        template = (ROOT / 'templates' / 'base.html').read_text(encoding='utf-8')
        paths = re.findall(r"url_for\('static',\s*filename='([^']+)'\)", template)
        self.assertTrue(paths)
        for name in paths:
            with self.subTest(asset=name):
                current = ROOT / 'static'
                for part in Path(name).parts:
                    self.assertIn(part, [entry.name for entry in current.iterdir()])
                    current /= part
                self.assertTrue(current.is_file())


if __name__ == '__main__':
    unittest.main()
