using System.Text.Json;
using Azure.Core;
using Azure.ResourceManager;
using Azure.ResourceManager.Resources;
using Microsoft.Extensions.Configuration;

namespace MonitoringV2.Services;

public sealed class ResourceInventoryService
{
    private readonly ArmClient armClient;
    private readonly SubscriptionResource subscription;

    public ResourceInventoryService(
        IConfiguration configuration,
        TokenCredential credential)
    {
        var subscriptionId = configuration["AZURE_SUBSCRIPTION_ID"];
        if (!Guid.TryParse(subscriptionId, out _))
        {
            throw new InvalidOperationException(
                "AZURE_SUBSCRIPTION_ID must contain a valid subscription ID.");
        }

        armClient = new ArmClient(credential);
        subscription = armClient.GetSubscriptionResource(
            new ResourceIdentifier($"/subscriptions/{subscriptionId}"));
    }

    public async Task<IReadOnlyList<ResourceSummary>> ListResourcesAsync(
        CancellationToken cancellationToken)
    {
        var resources = await GetResourceDataAsync(cancellationToken);
        return SortResources(resources.Select(CreateSummary));
    }

    public async Task<ResourceGraph> GetResourceGraphAsync(
        CancellationToken cancellationToken)
    {
        var resourceData = await GetResourceDataAsync(cancellationToken);
        var nodes = SortResources(resourceData.Select(CreateSummary));
        var nodesById = nodes.ToDictionary(
            resource => resource.Id,
            StringComparer.OrdinalIgnoreCase);
        var edges = new List<ResourceGraphEdge>();
        var edgeKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        void AddEdge(string source, string target, string relationship)
        {
            if (!nodesById.TryGetValue(source, out var sourceNode) ||
                !nodesById.TryGetValue(target, out var targetNode))
            {
                throw new InvalidOperationException(
                    "Resource graph edges must reference resources in the graph.");
            }

            source = sourceNode.Id;
            target = targetNode.Id;
            if (source.Equals(target, StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            var key = $"{source}\n{target}\n{relationship}";
            if (edgeKeys.Add(key))
            {
                edges.Add(new ResourceGraphEdge(source, target, relationship));
            }
        }

        foreach (var resource in resourceData)
        {
            var sourceId = resource.Id.ToString();

            if (!string.IsNullOrWhiteSpace(resource.ManagedBy) &&
                nodesById.ContainsKey(resource.ManagedBy))
            {
                AddEdge(sourceId, resource.ManagedBy, "managed by");
            }

            var userAssignedIdentities = resource.Identity?.UserAssignedIdentities;
            if (userAssignedIdentities is not null)
            {
                foreach (var identityId in userAssignedIdentities.Keys)
                {
                    var targetId = identityId.ToString();
                    if (nodesById.ContainsKey(targetId))
                    {
                        AddEdge(sourceId, targetId, "uses identity");
                    }
                }
            }

            if (resource.Properties is not null)
            {
                using var properties = JsonDocument.Parse(resource.Properties.ToString());
                AddResourceReferences(
                    properties.RootElement,
                    string.Empty,
                    sourceId,
                    nodesById,
                    AddEdge);
            }
        }

        return new ResourceGraph(
            nodes,
            edges
                .OrderBy(edge => edge.Source, StringComparer.OrdinalIgnoreCase)
                .ThenBy(edge => edge.Target, StringComparer.OrdinalIgnoreCase)
                .ThenBy(edge => edge.Relationship, StringComparer.OrdinalIgnoreCase)
                .ToArray());
    }

    private async Task<List<GenericResourceData>> GetResourceDataAsync(
        CancellationToken cancellationToken)
    {
        var resources = new List<GenericResourceData>();
        await foreach (var resource in subscription.GetGenericResourcesAsync(
                           cancellationToken: cancellationToken))
        {
            resources.Add(resource.Data);
        }

        return resources;
    }

    private static ResourceSummary CreateSummary(GenericResourceData data) =>
        new(
            data.Id.ToString(),
            data.Name,
            data.ResourceType.ToString(),
            string.IsNullOrWhiteSpace(data.Location.Name) ? null : data.Location.Name,
            data.Tags?.ToDictionary(tag => tag.Key, tag => tag.Value)
                ?? new Dictionary<string, string>());

    private static ResourceSummary[] SortResources(IEnumerable<ResourceSummary> resources) =>
        resources
            .OrderBy(resource => resource.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(resource => resource.Id, StringComparer.OrdinalIgnoreCase)
            .ToArray();

    private static void AddResourceReferences(
        JsonElement value,
        string path,
        string sourceId,
        IReadOnlyDictionary<string, ResourceSummary> knownResources,
        Action<string, string, string> addEdge)
    {
        switch (value.ValueKind)
        {
            case JsonValueKind.String:
                var targetId = value.GetString();
                if (targetId is not null && knownResources.ContainsKey(targetId))
                {
                    addEdge(sourceId, targetId, GetRelationship(path));
                }

                break;
            case JsonValueKind.Object:
                foreach (var property in value.EnumerateObject())
                {
                    var childPath = string.IsNullOrEmpty(path)
                        ? property.Name
                        : $"{path}.{property.Name}";
                    AddResourceReferences(
                        property.Value,
                        childPath,
                        sourceId,
                        knownResources,
                        addEdge);
                }

                break;
            case JsonValueKind.Array:
                foreach (var item in value.EnumerateArray())
                {
                    AddResourceReferences(item, path, sourceId, knownResources, addEdge);
                }

                break;
        }
    }

    private static string GetRelationship(string path)
    {
        if (path.Contains("serverFarmId", StringComparison.OrdinalIgnoreCase))
        {
            return "hosted by";
        }

        if (path.Contains("managedEnvironmentId", StringComparison.OrdinalIgnoreCase))
        {
            return "runs in";
        }

        if (path.Contains("workspaceId", StringComparison.OrdinalIgnoreCase) ||
            path.Contains("workspaceResourceId", StringComparison.OrdinalIgnoreCase))
        {
            return "sends logs to";
        }

        if (path.Contains("privateLinkServiceId", StringComparison.OrdinalIgnoreCase))
        {
            return "connects to";
        }

        return "references";
    }
}
