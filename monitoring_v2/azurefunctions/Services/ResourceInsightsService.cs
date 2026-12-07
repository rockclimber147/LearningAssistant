using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Azure.Core;
using Microsoft.Extensions.Configuration;

namespace MonitoringV2.Services;

public sealed class ResourceInsightsService
{
    private const string ManagementScope = "https://management.azure.com/.default";
    private const string CostTimeframe = "MonthToDate";
    private readonly HttpClient httpClient;
    private readonly TokenCredential credential;
    private readonly string subscriptionId;

    public ResourceInsightsService(
        HttpClient httpClient,
        TokenCredential credential,
        IConfiguration configuration)
    {
        this.httpClient = httpClient;
        this.credential = credential;
        subscriptionId = configuration["AZURE_SUBSCRIPTION_ID"] ?? string.Empty;
        if (!Guid.TryParse(subscriptionId, out _))
        {
            throw new InvalidOperationException(
                "AZURE_SUBSCRIPTION_ID must contain a valid subscription ID.");
        }
    }

    public bool IsResourceInSubscription(string resourceId)
    {
        var prefix = $"/subscriptions/{subscriptionId}/";
        return resourceId.StartsWith(prefix, StringComparison.OrdinalIgnoreCase) &&
            !resourceId.Contains('?') &&
            !resourceId.Contains('#') &&
            !resourceId.Contains('\\') &&
            !resourceId.Split('/').Any(segment => segment is "." or "..");
    }

    public async Task<ResourceHealthSummary> GetHealthAsync(
        string resourceId,
        CancellationToken cancellationToken)
    {
        var escapedResourceId = EscapeResourceId(resourceId);
        using var response = await SendAsync(
            HttpMethod.Get,
            $"{escapedResourceId}/providers/Microsoft.ResourceHealth/availabilityStatuses/current?api-version=2025-05-01",
            cancellationToken);

        if (response.StatusCode is HttpStatusCode.NotFound or HttpStatusCode.NoContent)
        {
            return new ResourceHealthSummary(
                "NotReported",
                "No health status reported",
                "Azure Resource Health does not currently report a status for this resource.",
                null,
                null);
        }

        if (response.StatusCode == HttpStatusCode.UnprocessableEntity &&
            await IsUnsupportedResourceTypeAsync(response.Content, cancellationToken))
        {
            return new ResourceHealthSummary(
                "NotReported",
                "Unsupported resource type",
                "Azure Resource Health does not support this resource type.",
                null,
                null);
        }

        response.EnsureSuccessStatusCode();
        using var document = await JsonDocument.ParseAsync(
            await response.Content.ReadAsStreamAsync(cancellationToken),
            cancellationToken: cancellationToken);
        var properties = GetRequiredProperty(document.RootElement, "properties");

        return new ResourceHealthSummary(
            GetRequiredString(properties, "availabilityState"),
            GetOptionalString(properties, "title"),
            GetOptionalString(properties, "summary"),
            GetOptionalString(properties, "detailedStatus"),
            GetOptionalDateTime(properties, "reportedTime"));
    }

    public async Task<ResourceCostSummary> GetCostAsync(
        string resourceId,
        CancellationToken cancellationToken)
    {
        var requestBody = new
        {
            type = "ActualCost",
            timeframe = CostTimeframe,
            dataset = new
            {
                granularity = "None",
                aggregation = new
                {
                    totalCost = new
                    {
                        name = "PreTaxCost",
                        function = "Sum",
                    },
                },
                grouping = new[]
                {
                    new { type = "Dimension", name = "ResourceId" },
                },
                filter = new
                {
                    dimensions = new
                    {
                        name = "ResourceId",
                        @operator = "In",
                        values = new[] { resourceId },
                    },
                },
            },
        };
        using var response = await SendAsync(
            HttpMethod.Post,
            $"/subscriptions/{subscriptionId}/providers/Microsoft.CostManagement/query?api-version=2023-03-01",
            cancellationToken,
            new StringContent(
                JsonSerializer.Serialize(requestBody),
                Encoding.UTF8,
                "application/json"));

        if (response.StatusCode is HttpStatusCode.NoContent or HttpStatusCode.NotFound)
        {
            return new ResourceCostSummary(CostTimeframe, Array.Empty<ResourceCostEntry>());
        }

        response.EnsureSuccessStatusCode();
        using var document = await JsonDocument.ParseAsync(
            await response.Content.ReadAsStreamAsync(cancellationToken),
            cancellationToken: cancellationToken);

        return new ResourceCostSummary(
            CostTimeframe,
            ParseCostEntries(document.RootElement, resourceId));
    }

    private async Task<HttpResponseMessage> SendAsync(
        HttpMethod method,
        string requestUri,
        CancellationToken cancellationToken,
        HttpContent? content = null)
    {
        var token = await credential.GetTokenAsync(
            new TokenRequestContext(new[] { ManagementScope }),
            cancellationToken);
        using var request = new HttpRequestMessage(method, requestUri)
        {
            Content = content,
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
        return await httpClient.SendAsync(
            request,
            HttpCompletionOption.ResponseHeadersRead,
            cancellationToken);
    }

    private static IReadOnlyList<ResourceCostEntry> ParseCostEntries(
        JsonElement response,
        string resourceId)
    {
        var properties = GetRequiredProperty(response, "properties");
        var columnIndexes = GetRequiredArray(properties, "columns")
            .EnumerateArray()
            .Select((column, index) => new
            {
                Name = GetRequiredString(column, "name"),
                Index = index,
            })
            .ToDictionary(column => column.Name, column => column.Index, StringComparer.OrdinalIgnoreCase);
        var amountIndex = GetColumnIndex(columnIndexes, "PreTaxCost");
        var resourceIdIndex = GetColumnIndex(columnIndexes, "ResourceId");
        var currencyIndex = GetColumnIndex(columnIndexes, "Currency");
        var amountsByCurrency = new Dictionary<string, decimal>(StringComparer.OrdinalIgnoreCase);

        foreach (var row in GetRequiredArray(properties, "rows").EnumerateArray())
        {
            if (row.ValueKind != JsonValueKind.Array ||
                row.GetArrayLength() <= Math.Max(amountIndex, Math.Max(resourceIdIndex, currencyIndex)))
            {
                throw new JsonException("Cost query returned a malformed row.");
            }

            var rowResourceId = row[resourceIdIndex].ValueKind == JsonValueKind.String
                ? row[resourceIdIndex].GetString()
                : null;
            if (!string.Equals(rowResourceId, resourceId, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (!row[amountIndex].TryGetDecimal(out var amount))
            {
                throw new JsonException("Cost query returned a non-numeric amount.");
            }

            var currency = row[currencyIndex].ValueKind == JsonValueKind.String
                ? row[currencyIndex].GetString()
                : null;
            if (string.IsNullOrWhiteSpace(currency))
            {
                throw new JsonException("Cost query returned no currency.");
            }

            amountsByCurrency[currency] = amountsByCurrency.TryGetValue(currency, out var current)
                ? current + amount
                : amount;
        }

        return amountsByCurrency
            .OrderBy(entry => entry.Key, StringComparer.OrdinalIgnoreCase)
            .Select(entry => new ResourceCostEntry(entry.Value, entry.Key))
            .ToArray();
    }

    private static int GetColumnIndex(
        IReadOnlyDictionary<string, int> columnIndexes,
        string name) =>
        columnIndexes.TryGetValue(name, out var index)
            ? index
            : throw new JsonException(
                string.Format(CultureInfo.InvariantCulture, "Cost query is missing the {0} column.", name));

    private static string EscapeResourceId(string resourceId) =>
        "/" + string.Join(
            "/",
            resourceId.Split('/', StringSplitOptions.RemoveEmptyEntries)
                .Select(Uri.EscapeDataString));

    private static async Task<bool> IsUnsupportedResourceTypeAsync(
        HttpContent content,
        CancellationToken cancellationToken)
    {
        using var document = await JsonDocument.ParseAsync(
            await content.ReadAsStreamAsync(cancellationToken),
            cancellationToken: cancellationToken);
        return document.RootElement.ValueKind == JsonValueKind.Object &&
            document.RootElement.TryGetProperty("code", out var code) &&
            code.ValueKind == JsonValueKind.String &&
            string.Equals(code.GetString(), "UnsupportedResourceType", StringComparison.Ordinal);
    }

    private static string GetRequiredString(JsonElement element, string propertyName) =>
        GetOptionalString(element, propertyName)
            ?? throw new JsonException($"Azure response is missing {propertyName}.");

    private static JsonElement GetRequiredProperty(
        JsonElement element,
        string propertyName) =>
        element.ValueKind == JsonValueKind.Object &&
        element.TryGetProperty(propertyName, out var property)
            ? property
            : throw new JsonException($"Azure response is missing {propertyName}.");

    private static JsonElement GetRequiredArray(
        JsonElement element,
        string propertyName)
    {
        var property = GetRequiredProperty(element, propertyName);
        return property.ValueKind == JsonValueKind.Array
            ? property
            : throw new JsonException($"Azure response property {propertyName} must be an array.");
    }

    private static string? GetOptionalString(JsonElement element, string propertyName) =>
        element.ValueKind == JsonValueKind.Object &&
        element.TryGetProperty(propertyName, out var property) &&
        property.ValueKind == JsonValueKind.String
            ? property.GetString()
            : null;

    private static DateTimeOffset? GetOptionalDateTime(JsonElement element, string propertyName) =>
        element.ValueKind == JsonValueKind.Object &&
        element.TryGetProperty(propertyName, out var property) &&
        property.ValueKind == JsonValueKind.String &&
        property.TryGetDateTimeOffset(out var value)
            ? value
            : null;
}
