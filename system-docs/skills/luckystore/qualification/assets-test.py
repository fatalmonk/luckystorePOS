"""Verify that malformed but CRC-valid PNG data cannot pass asset qualification."""
import importlib.util
from pathlib import Path
import struct
import unittest
import zlib

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('skill_assets', HERE / 'assets.py')
assets = importlib.util.module_from_spec(spec)
spec.loader.exec_module(assets)


def chunk(kind, body):
    return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body))


class AssetTests(unittest.TestCase):
    def test_truncated_scanline_stream_rejected_even_with_valid_crc(self):
        png = (b'\x89PNG\r\n\x1a\n'
               + chunk(b'IHDR', struct.pack('>IIBBBBB', 1600, 2000, 8, 2, 0, 0, 0))
               + chunk(b'IDAT', zlib.compress(b'\x00'))
               + chunk(b'IEND', b''))
        with self.assertRaisesRegex(RuntimeError, 'scanlines'):
            assets.validate_png(png, 'truncated')

    def test_missing_ihdr_rejected(self):
        png = b'\x89PNG\r\n\x1a\n' + chunk(b'IDAT', zlib.compress(b'\x00')) + chunk(b'IEND', b'')
        with self.assertRaisesRegex(RuntimeError, 'IHDR'):
            assets.validate_png(png, 'missing')

    def test_shipped_image_decodes(self):
        image = HERE.parent / 'skills/artifact-template-lucky-store-monthly-flyer/assets/preview.png'
        assets.validate_png(image.read_bytes(), 'preview')


if __name__ == '__main__':
    unittest.main(verbosity=2)
