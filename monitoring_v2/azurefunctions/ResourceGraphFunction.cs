using System.Net;
using System.Text.Json;
using Azure;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using MonitoringV2.Services;

namespace MonitoringV2;

public class ResourceGraphFunction(
    ResourceInventoryService resourceInventory,
    ILogger<ResourceGraphFunction> logger)
{
    [Function(nameof(ResourceGraphFunction))]
    public async Task<HttpResponseData> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "resource-graph")]
        HttpRequestData request,
        CancellationToken cancellationToken)
    {
        try
        {
            var graph = await resourceInventory.GetResourceGraphAsync(cancellationToken);
            return CreateJsonResponse(request, HttpStatusCode.OK, graph);
        }
        catch (RequestFailedException exception)
        {
            logger.LogError(exception, "Azure Resource Manager graph request failed.");
            return CreateJsonResponse(
                request,
                HttpStatusCode.BadGateway,
                new { error = "Unable to load Azure resource relationships." });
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
