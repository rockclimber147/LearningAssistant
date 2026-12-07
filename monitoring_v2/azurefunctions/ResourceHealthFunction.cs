using System.Net;
using System.Text.Json;
using Azure.Identity;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;
using Microsoft.Extensions.Logging;
using MonitoringV2.Services;

namespace MonitoringV2;

public class ResourceHealthFunction(
    ResourceInsightsService insights,
    ILogger<ResourceHealthFunction> logger)
{
    [Function(nameof(ResourceHealthFunction))]
    public async Task<HttpResponseData> Run(
        [HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "resource-health")]
        HttpRequestData request,
        CancellationToken cancellationToken)
    {
        if (!TryGetResourceId(request, insights, out var resourceId))
        {
            return CreateJsonResponse(
                request,
                HttpStatusCode.BadRequest,
                new { error = "Provide a resourceId from the configured subscription." });
        }

        try
        {
            var health = await insights.GetHealthAsync(resourceId, cancellationToken);
            return CreateJsonResponse(request, HttpStatusCode.OK, new { health });
        }
        catch (HttpRequestException exception) when (
            exception.StatusCode == HttpStatusCode.TooManyRequests)
        {
            logger.LogWarning(exception, "Azure Resource Health rate-limited the request for {ResourceId}.", resourceId);
            return CreateJsonResponse(
                request,
                HttpStatusCode.TooManyRequests,
                new { error = "Azure Resource Health is temporarily rate-limiting requests. Try again shortly." });
        }
        catch (Exception exception) when (
            exception is HttpRequestException or AuthenticationFailedException or JsonException)
        {
            logger.LogError(exception, "Unable to load Resource Health for {ResourceId}.", resourceId);
            return CreateJsonResponse(
                request,
                HttpStatusCode.BadGateway,
                new { error = "Unable to load Azure Resource Health." });
        }
    }

    private static bool TryGetResourceId(
        HttpRequestData request,
        ResourceInsightsService insights,
        out string resourceId)
    {
        var values = request.Query.GetValues("resourceId");
        resourceId = values?.Length == 1 ? values[0] ?? string.Empty : string.Empty;
        return !string.IsNullOrWhiteSpace(resourceId) &&
            insights.IsResourceInSubscription(resourceId);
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
