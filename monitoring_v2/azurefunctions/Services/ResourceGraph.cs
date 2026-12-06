using System.Text.Json.Serialization;

namespace MonitoringV2.Services;

public sealed record ResourceGraph(
    [property: JsonPropertyName("nodes")] IReadOnlyList<ResourceSummary> Nodes,
    [property: JsonPropertyName("edges")] IReadOnlyList<ResourceGraphEdge> Edges);

public sealed record ResourceGraphEdge(
    [property: JsonPropertyName("source")] string Source,
    [property: JsonPropertyName("target")] string Target,
    [property: JsonPropertyName("relationship")] string Relationship);
