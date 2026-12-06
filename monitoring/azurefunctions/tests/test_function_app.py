import json
import unittest
from unittest.mock import MagicMock, patch

import azure.functions as func
from azure.core.exceptions import HttpResponseError

from function_app import health, list_resources


class FunctionAppTests(unittest.TestCase):
    def test_health_returns_json_status(self) -> None:
        response = health(_request())

        self.assertEqual(response.status_code, 200)
        self.assertEqual(json.loads(response.get_body()), {"status": "ok"})

    @patch("function_app.ResourceService")
    def test_resource_endpoint_returns_inventory(self, service_factory: MagicMock) -> None:
        service_factory.return_value.list_resources.return_value = [
            {
                "id": "/resources/example",
                "name": "example",
                "type": "Example/type",
                "location": None,
            }
        ]

        response = list_resources(_request())

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            json.loads(response.get_body()),
            {
                "resources": [
                    {
                        "id": "/resources/example",
                        "name": "example",
                        "type": "Example/type",
                        "location": None,
                    }
                ]
            },
        )

    @patch("function_app.ResourceService")
    def test_resource_endpoint_reports_arm_failures(self, service_factory: MagicMock) -> None:
        service_factory.return_value.list_resources.side_effect = HttpResponseError(
            message="ARM unavailable"
        )

        with self.assertLogs(level="ERROR"):
            response = list_resources(_request())

        self.assertEqual(response.status_code, 502)
        self.assertEqual(
            json.loads(response.get_body()),
            {"error": "Unable to load Azure resources."},
        )


def _request() -> func.HttpRequest:
    return func.HttpRequest(
        method="GET",
        url="https://example.test/api/health",
        headers={},
        params={},
        route_params={},
        body=b"",
    )


if __name__ == "__main__":
    unittest.main()
