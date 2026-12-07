import unittest

from argon2 import PasswordHasher

from learningassistant_app.backend.app.config import get_auth_settings, get_cors_origins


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


class AuthSettingsTests(unittest.TestCase):
    def test_reads_hash_and_cookie_settings(self) -> None:
        password_hash = PasswordHasher().hash("configured-password")
        settings = get_auth_settings(
            {
                "LEARNING_ASSISTANT_PASSWORD_HASH": password_hash,
                "LEARNING_ASSISTANT_SESSION_SECRET": "s" * 32,
                "LEARNING_ASSISTANT_COOKIE_SECURE": "false",
                "LEARNING_ASSISTANT_COOKIE_SAMESITE": "strict",
            }
        )

        self.assertEqual(settings.password_hash, password_hash)
        self.assertEqual(settings.session_secret, "s" * 32)
        self.assertFalse(settings.cookie_secure)
        self.assertEqual(settings.cookie_samesite, "strict")

    def test_requires_an_argon2id_hash_and_a_long_session_secret(self) -> None:
        with self.assertRaises(ValueError):
            get_auth_settings(
                {
                    "LEARNING_ASSISTANT_PASSWORD_HASH": "plaintext",
                    "LEARNING_ASSISTANT_SESSION_SECRET": "s" * 32,
                }
            )

        with self.assertRaises(ValueError):
            get_auth_settings(
                {
                    "LEARNING_ASSISTANT_PASSWORD_HASH": "$argon2id$malformed",
                    "LEARNING_ASSISTANT_SESSION_SECRET": "too-short",
                }
            )

    def test_rejects_insecure_samesite_none(self) -> None:
        with self.assertRaises(ValueError):
            get_auth_settings(
                {
                    "LEARNING_ASSISTANT_PASSWORD_HASH": "$argon2id$malformed",
                    "LEARNING_ASSISTANT_SESSION_SECRET": "s" * 32,
                    "LEARNING_ASSISTANT_COOKIE_SECURE": "false",
                    "LEARNING_ASSISTANT_COOKIE_SAMESITE": "none",
                }
            )
