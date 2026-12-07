import os
import unittest
from unittest.mock import patch

from argon2 import PasswordHasher
from fastapi.testclient import TestClient

from learningassistant_app.backend.app.api.dependencies import get_file_service


class FakeFileService:
    async def list_files(self) -> list[dict[str, object]]:
        return []


class AuthFlowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        environment = patch.dict(
            os.environ,
            {
                "LEARNING_ASSISTANT_PASSWORD_HASH": PasswordHasher().hash("test-password"),
                "LEARNING_ASSISTANT_SESSION_SECRET": "test-session-secret-" * 3,
                "LEARNING_ASSISTANT_COOKIE_SECURE": "false",
                "LEARNING_ASSISTANT_COOKIE_SAMESITE": "lax",
                "LEARNING_ASSISTANT_CORS_ORIGINS": "http://localhost:4200",
            },
        )
        environment.start()
        cls.addClassCleanup(environment.stop)

        from learningassistant_app.backend.main import app

        app.dependency_overrides[get_file_service] = lambda: FakeFileService()
        cls.addClassCleanup(app.dependency_overrides.clear)
        cls.client = TestClient(app)
        cls.addClassCleanup(cls.client.close)

    def setUp(self) -> None:
        self.client.cookies.clear()

    def test_protected_api_routes_require_a_session(self) -> None:
        self.assertFalse(self.client.get("/api/auth/session").json()["authenticated"])
        self.assertEqual(self.client.get("/api/files").status_code, 401)
        self.assertEqual(self.client.get("/api/health").status_code, 401)
        self.assertEqual(self.client.get("/health").status_code, 200)

    def test_login_rejects_wrong_password_and_untrusted_origin(self) -> None:
        wrong_origin = self.client.post(
            "/api/auth/login",
            json={"password": "test-password"},
            headers={"Origin": "https://untrusted.example"},
        )
        self.assertEqual(wrong_origin.status_code, 403)

        wrong_password = self.client.post(
            "/api/auth/login",
            json={"password": "incorrect-password"},
            headers={"Origin": "http://localhost:4200"},
        )
        self.assertEqual(wrong_password.status_code, 401)

    def test_login_cookie_authenticates_routes_and_logout_clears_session(self) -> None:
        response = self.client.post(
            "/api/auth/login",
            json={"password": "test-password"},
            headers={"Origin": "http://localhost:4200"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json()["authenticated"])
        self.assertEqual(
            response.headers["access-control-allow-origin"],
            "http://localhost:4200",
        )
        self.assertEqual(response.headers["access-control-allow-credentials"], "true")
        cookie = response.headers["set-cookie"].lower()
        self.assertIn("httponly", cookie)
        self.assertIn("samesite=lax", cookie)
        self.assertNotIn("secure", cookie)
        self.assertTrue(self.client.get("/api/auth/session").json()["authenticated"])
        self.assertEqual(self.client.get("/api/files").json(), [])
        self.assertEqual(self.client.get("/api/health").status_code, 200)

        logout = self.client.post(
            "/api/auth/logout",
            headers={"Origin": "http://localhost:4200"},
        )
        self.assertEqual(logout.status_code, 204)
        self.assertFalse(self.client.get("/api/auth/session").json()["authenticated"])
