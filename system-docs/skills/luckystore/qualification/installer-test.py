"""Focused installer failure and symlink regression fixtures."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


HERE = Path(__file__).resolve().parents[1]


class InstallerTests(unittest.TestCase):
    def test_missing_source_skills_has_actionable_error(self):
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp).resolve() / 'source'
            source.mkdir()
            (source / 'install.py').write_bytes((HERE / 'install.py').read_bytes())
            (source / 'SHA256.json').write_text(json.dumps({}))
            result = subprocess.run([sys.executable, str(source / 'install.py'),
                                     'install', '--sandbox', str(Path(temp).resolve() / 'sandbox')],
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Source skills directory not found:', result.stderr)
            self.assertNotIn('Traceback', result.stderr)
            self.assertFalse((Path(temp).resolve() / 'sandbox').exists())

    def test_symlinked_sandbox_parent_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            (root / 'outside').mkdir()
            (root / 'sandbox').mkdir()
            (root / 'sandbox' / '.agents').symlink_to(root / 'outside', target_is_directory=True)
            result = subprocess.run([sys.executable, str(HERE / 'install.py'),
                                     'install', '--sandbox', str(root / 'sandbox')],
                                    capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('Symlinked ancestor rejected', result.stderr)
            self.assertEqual(list((root / 'outside').iterdir()), [])

    def test_install_then_verify_exact_manifest_in_sandbox(self):
        with tempfile.TemporaryDirectory() as temp:
            sandbox = Path(temp).resolve() / 'sandbox'
            for action in ('install', 'verify'):
                result = subprocess.run([sys.executable, str(HERE / 'install.py'),
                                         action, '--sandbox', str(sandbox)],
                                        capture_output=True, text=True)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(result.stdout.count('PASS '), 3)


if __name__ == '__main__':
    unittest.main(verbosity=2)
