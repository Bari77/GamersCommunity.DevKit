using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GamersCommunity.Core.Enums;
using GamersCommunity.Core.Exceptions;
using GamersCommunity.Core.Rabbit;
using Moq;

namespace DevGateway.Tests;

public sealed class DevGatewayEndpointsTests : IDisposable
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly DevGatewayFactory _factory = new();
    private readonly HttpClient _client;
    private BusMessage? _sent;

    public DevGatewayEndpointsTests()
    {
        _factory.Rpc.Setup(r => r.CallAsync("mygame_queue", It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, CancellationToken>((_, payload, _) => _sent = JsonSerializer.Deserialize<BusMessage>(payload, JsonOptions))
            .ReturnsAsync("""[{"id":7}]""");
        _client = _factory.CreateClient();
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    [Fact]
    public async Task Health_answers_without_the_bus()
    {
        var body = await _client.GetFromJsonAsync<JsonElement>("/api/health");

        Assert.Equal("Healthy", body.GetProperty("status").GetString());
        Assert.Null(_sent);
    }

    [Theory]
    [InlineData("GET", "/api/mygame/items", "List", null, HttpStatusCode.OK)]
    [InlineData("GET", "/api/mygame/items/3", "Get", 3, HttpStatusCode.OK)]
    [InlineData("POST", "/api/mygame/items", "Create", null, HttpStatusCode.Created)]
    [InlineData("PUT", "/api/mygame/items", "Update", null, HttpStatusCode.NoContent)]
    [InlineData("PUT", "/api/mygame/items/3", "Update", 3, HttpStatusCode.NoContent)]
    [InlineData("DELETE", "/api/mygame/items", "Delete", null, HttpStatusCode.NoContent)]
    [InlineData("DELETE", "/api/mygame/items/3", "Delete", 3, HttpStatusCode.NoContent)]
    [InlineData("POST", "/api/mygame/items/actions/Sort", "Sort", null, HttpStatusCode.OK)]
    [InlineData("POST", "/api/mygame/items/3/actions/Sort", "Sort", 3, HttpStatusCode.OK)]
    public async Task Routes_become_bus_messages(string method, string url, string action, int? id, HttpStatusCode expected)
    {
        var response = await SendAsync(method, url, """{"name":"Sword"}""");

        Assert.Equal(expected, response.StatusCode);
        Assert.NotNull(_sent);
        Assert.Equal(BusServiceTypeEnum.DATA, _sent.Type);
        Assert.Equal("items", _sent.Resource);
        Assert.Equal(action, _sent.Action);
        Assert.Equal(id, _sent.Id);
        if (method is "POST" or "PUT")
        {
            Assert.Equal("""{"name":"Sword"}""", _sent.Data);
        }

        if (expected == HttpStatusCode.OK)
        {
            Assert.Equal("application/json", response.Content.Headers.ContentType?.MediaType);
            Assert.Equal("""[{"id":7}]""", await response.Content.ReadAsStringAsync());
        }
    }

    [Fact]
    public async Task Messages_carry_the_fake_caller()
    {
        await _client.GetAsync("/api/mygame/items");

        Assert.Equal("local-dev", _sent?.Caller?.Username);
        Assert.Contains("member", _sent!.Caller!.Roles);
    }

    [Theory]
    [InlineData("GET", "/api/othergame/items", HttpStatusCode.BadRequest)]
    [InlineData("GET", "/api/mygame/unknown", HttpStatusCode.Unauthorized)]
    [InlineData("POST", "/api/mygame/health/actions/Reset", HttpStatusCode.Unauthorized)]
    public async Task What_the_game_does_not_declare_never_reaches_the_bus(string method, string url, HttpStatusCode expected)
    {
        var response = await SendAsync(method, url, "{}");

        Assert.Equal(expected, response.StatusCode);
        Assert.Null(_sent);
    }

    [Fact]
    public async Task Declared_actions_use_the_type_of_their_resource()
    {
        var response = await SendAsync("POST", "/api/mygame/health/actions/check", "{}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(BusServiceTypeEnum.INFRA, _sent?.Type);
    }

    [Fact]
    public async Task Errors_of_the_consumer_keep_their_code_and_status()
    {
        FailWith(new NotFoundException("ITEM_NOT_FOUND", "No such item."));

        var response = await _client.GetAsync("/api/mygame/items/3");
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("ITEM_NOT_FOUND", body.GetProperty("code").GetString());
    }

    [Fact]
    public async Task Unexpected_errors_stay_private()
    {
        FailWith(new InvalidOperationException("secret detail"));

        var response = await _client.GetAsync("/api/mygame/items");

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.DoesNotContain("secret detail", await response.Content.ReadAsStringAsync());
    }

    private void FailWith(Exception exception) =>
        _factory.Rpc.Setup(r => r.CallAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>())).ThrowsAsync(exception);

    private Task<HttpResponseMessage> SendAsync(string method, string url, string body)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), url);
        if (method is "POST" or "PUT")
        {
            request.Content = new StringContent(body);
        }

        return _client.SendAsync(request);
    }
}
