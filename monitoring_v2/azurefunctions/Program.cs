using Azure.Core;
using Azure.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using MonitoringV2.Services;

var host = new HostBuilder()
    .ConfigureFunctionsWorkerDefaults()
    .ConfigureServices(services =>
    {
        services.AddSingleton<TokenCredential>(_ => new DefaultAzureCredential());
        services.AddSingleton<ResourceInventoryService>();
        services.AddHttpClient<ResourceInsightsService>(client =>
        {
            client.BaseAddress = new Uri("https://management.azure.com/");
        });
    })
    .Build();

host.Run();
