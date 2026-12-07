using System.Text.Json.Serialization;

namespace MonitoringV2.Services;

public sealed record ResourceSummary(
    [property: JsonPropertyName("id")] string Id,
    [property: JsonPropertyName("name")] string Name,
    [property: JsonPropertyName("type")] string Type,
    [property: JsonPropertyName("location")] string? Location,
    [property: JsonPropertyName("tags")] IReadOnlyDictionary<string, string> Tags);
