import os
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from services.resource_service import ResourceService


class ResourceServiceTests(unittest.TestCase):
    @patch("services.resource_service.ResourceManagementClient")
    @patch("services.resource_service.DefaultAzureCredential")
    def test_lists_resources_in_name_order(
        self,
        credential_factory: MagicMock,
        resource_client_factory: MagicMock,
    ) -> None:
        credential = credential_factory.return_value
        client = resource_client_factory.return_value
        client.resources.list.return_value = [
            SimpleNamespace(
                id="/resources/z",
                name="zeta",
                type="Example/z",
                location=None,
            ),
            SimpleNamespace(
                id="/resources/a",
                name="alpha",
                type="Example/a",
                location="centralus",
            ),
        ]

        with patch.dict(os.environ, {"AZURE_SUBSCRIPTION_ID": "subscription-id"}):
            resources = ResourceService().list_resources()

        self.assertEqual([resource["name"] for resource in resources], ["alpha", "zeta"])
        resource_client_factory.assert_called_once_with(credential, "subscription-id")
        client.close.assert_called_once()
        credential.close.assert_called_once()

    @patch("services.resource_service.ResourceManagementClient")
    @patch("services.resource_service.DefaultAzureCredential")
    def test_closes_credentials_when_resource_listing_fails(
        self,
        credential_factory: MagicMock,
        resource_client_factory: MagicMock,
    ) -> None:
        credential = credential_factory.return_value
        client = resource_client_factory.return_value
        client.resources.list.side_effect = RuntimeError("request failed")

        with patch.dict(os.environ, {"AZURE_SUBSCRIPTION_ID": "subscription-id"}):
            with self.assertRaisesRegex(RuntimeError, "request failed"):
                ResourceService().list_resources()

        client.close.assert_called_once()
        credential.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()
