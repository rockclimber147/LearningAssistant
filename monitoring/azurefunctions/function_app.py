import json
import logging

import azure.functions as func
from azure.core.exceptions import AzureError

from services.resource_service import ResourceService

app = func.FunctionApp(http_auth_level=func.AuthLevel.ANONYMOUS)


@app.route(route="health", methods=["GET"])
def health(_: func.HttpRequest) -> func.HttpResponse:
    return _json_response({"status": "ok"})


@app.route(route="resources", methods=["GET"])
def list_resources(_: func.HttpRequest) -> func.HttpResponse:
    try:
        resources = ResourceService().list_resources()
    except AzureError:
        logging.exception("Azure Resource Manager request failed.")
        return _json_response({"error": "Unable to load Azure resources."}, status_code=502)

    return _json_response({"resources": resources})


def _json_response(payload: object, status_code: int = 200) -> func.HttpResponse:
    return func.HttpResponse(
        body=json.dumps(payload),
        status_code=status_code,
        mimetype="application/json",
    )
