import os
from typing import TypedDict

from azure.identity import DefaultAzureCredential
from azure.mgmt.resource import ResourceManagementClient


class ResourceSummary(TypedDict):
    id: str
    name: str
    type: str
    location: str | None


class ResourceService:
    def list_resources(self) -> list[ResourceSummary]:
        subscription_id = os.environ["AZURE_SUBSCRIPTION_ID"]
        credential = DefaultAzureCredential()
        client = ResourceManagementClient(credential, subscription_id)

        try:
            return sorted(
                [
                    {
                        "id": resource.id,
                        "name": resource.name,
                        "type": resource.type,
                        "location": resource.location,
                    }
                    for resource in client.resources.list()
                ],
                key=lambda resource: resource["name"].casefold(),
            )
        finally:
            client.close()
            credential.close()
