import unittest

from app.config import get_cors_origins


class CorsOriginsTests(unittest.TestCase):
    def test_parses_multiple_origins_and_removes_trailing_slashes(self) -> None:
        origins = get_cors_origins(" https://app.example.com/, https://admin.example.com ")

        self.assertEqual(origins, ["https://app.example.com", "https://admin.example.com"])

    def test_rejects_non_origin_urls(self) -> None:
        with self.assertRaises(ValueError):
            get_cors_origins("https://app.example.com/workspace")

    def test_rejects_empty_origin_lists(self) -> None:
        with self.assertRaises(ValueError):
            get_cors_origins(" , ")
