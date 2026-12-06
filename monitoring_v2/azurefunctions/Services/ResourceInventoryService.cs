using Azure.Core;
using Azure.Identity;
using Azure.ResourceManager;
using Azure.ResourceManager.Resources;
using Microsoft.Extensions.Configuration;

namespace MonitoringV2.Services;

public sealed class ResourceInventoryService
{
    private readonly DefaultAzureCredential credential;
    private readonly ArmClient armClient;
    private readonly SubscriptionResource subscription;

    public ResourceInventoryService(IConfiguration configuration)
    {
        var subscriptionId = configuration["AZURE_SUBSCRIPTION_ID"];
        if (!Guid.TryParse(subscriptionId, out _))
        {
            throw new InvalidOperationException(
                "AZURE_SUBSCRIPTION_ID must contain a valid subscription ID.");
        }

        credential = new DefaultAzureCredential();
        armClient = new ArmClient(credential);
        subscription = armClient.GetSubscriptionResource(
            new ResourceIdentifier($"/subscriptions/{subscriptionId}"));
    }

    public async Task<IReadOnlyList<ResourceSummary>> ListResourcesAsync(
        CancellationToken cancellationToken)
    {
        var resources = new List<ResourceSummary>();
        await foreach (var resource in subscription.GetGenericResourcesAsync(
                           cancellationToken: cancellationToken))
        {
            var data = resource.Data;
            resources.Add(new ResourceSummary(
                data.Id.ToString(),
                data.Name,
                data.ResourceType.ToString(),
                string.IsNullOrWhiteSpace(data.Location.Name) ? null : data.Location.Name));
        }

        return resources
            .OrderBy(resource => resource.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(resource => resource.Id, StringComparer.OrdinalIgnoreCase)
            .ToArray();
    }
}
