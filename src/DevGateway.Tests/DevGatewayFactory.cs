using GamersCommunity.Core.Rabbit;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Moq;

namespace DevGateway.Tests;

/// <summary>Boots the real gateway with the configuration of a game, on top of a mocked message bus.</summary>
public sealed class DevGatewayFactory : WebApplicationFactory<Program>
{
    public Mock<IRabbitRpcClient> Rpc { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Not Development: its settings file declares the resources of another game.
        builder.UseEnvironment("Testing");
        builder.UseSetting("DevGateway:MicroserviceId", "mygame");
        builder.UseSetting("DevGateway:Queue", "mygame_queue");
        builder.UseSetting("DevGateway:Resources:0:Type", "INFRA");
        builder.UseSetting("DevGateway:Resources:0:Name", "Health");
        builder.UseSetting("DevGateway:Resources:0:Actions:0", "Check");
        builder.UseSetting("DevGateway:Resources:1:Type", "DATA");
        builder.UseSetting("DevGateway:Resources:1:Name", "Items");
        builder.ConfigureTestServices(services => services.AddSingleton(Rpc.Object));
    }
}
