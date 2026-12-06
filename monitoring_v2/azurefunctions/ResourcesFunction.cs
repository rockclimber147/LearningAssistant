using System.Net;
using System.Text.Json;
using Azure;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using MonitoringV2.Services;

namespace MonitoringV2;

public class ResourcesFunction(
    ResourceInventoryService resourceInventory,
    ILogger<ResourcesFunction> logger)
{
    [Function(nameof(ResourcesFunction))]
    public async Task<HttpResponseData> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "resources")]
        HttpRequestData request,
        CancellationToken cancellationToken)
    {
        try
        {
            var resources = await resourceInventory.ListResourcesAsync(cancellationToken);
            return CreateJsonResponse(request, HttpStatusCode.OK, new { resources });
        }
        catch (RequestFailedException exception)
        {
            logger.LogError(exception, "Azure Resource Manager request failed.");
            return CreateJsonResponse(
                request,
                HttpStatusCode.BadGateway,
                new { error = "Unable to load Azure resources." });
        }
    }

    private static HttpResponseData CreateJsonResponse(
        HttpRequestData request,
        HttpStatusCode statusCode,
        object payload)
    {
        var response = request.CreateResponse(statusCode);
        response.Headers.Add("Content-Type", "application/json; charset=utf-8");
        response.WriteString(JsonSerializer.Serialize(payload));
        return response;
    }
}
