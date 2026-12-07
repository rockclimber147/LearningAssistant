using System.Text.Json.Serialization;

namespace MonitoringV2.Services;

public sealed record ResourceHealthSummary(
    [property: JsonPropertyName("status")] string Status,
    [property: JsonPropertyName("title")] string? Title,
    [property: JsonPropertyName("summary")] string? Summary,
    [property: JsonPropertyName("detailedStatus")] string? DetailedStatus,
    [property: JsonPropertyName("reportedTime")] DateTimeOffset? ReportedTime);

public sealed record ResourceCostSummary(
    [property: JsonPropertyName("timeframe")] string Timeframe,
    [property: JsonPropertyName("entries")] IReadOnlyList<ResourceCostEntry> Entries);

public sealed record ResourceCostEntry(
    [property: JsonPropertyName("amount")] decimal Amount,
    [property: JsonPropertyName("currency")] string Currency);
