using System.Net.Http.Headers;
using System.Net;
using System.Security.Principal;
using System.ServiceModel;
using System.ServiceModel.Channels;
using System.Text;
using System.Text.Json;
using System.Xml;
using System.Xml.Linq;

static string GetString(JsonElement element, string propertyName, string fallback)
{
    if (element.TryGetProperty(propertyName, out var value) && value.ValueKind == JsonValueKind.String)
    {
        var result = value.GetString();
        if (!string.IsNullOrWhiteSpace(result))
        {
            return result;
        }
    }

    return fallback;
}

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var corsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? Array.Empty<string>();

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        if (corsOrigins.Length == 0)
        {
            policy.AllowAnyOrigin()
                .AllowAnyHeader()
                .AllowAnyMethod();
            return;
        }

        policy.WithOrigins(corsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "InfoGuard REST02 v1");
        options.RoutePrefix = "swagger";
    });
}

app.UseHttpsRedirection();
app.UseCors();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.MapGet("/debug/identity", (IConfiguration configuration) =>
{
    var identity = WindowsIdentity.GetCurrent();
    var soapUsername = configuration["Soap:Username"];
    var soapDomain = configuration["Soap:Domain"];
    return Results.Ok(new
    {
        name = identity?.Name,
        authenticationType = identity?.AuthenticationType,
        isAuthenticated = identity?.IsAuthenticated,
        impersonationLevel = identity?.ImpersonationLevel.ToString(),
        soapCredentialMode = string.IsNullOrWhiteSpace(soapUsername) ? "default" : "explicit",
        soapUsername = string.IsNullOrWhiteSpace(soapUsername) ? null : soapUsername,
        soapDomain = string.IsNullOrWhiteSpace(soapDomain) ? null : soapDomain
    });
});

app.MapGet("/debug/soap-sample", async (IConfiguration configuration, string email) =>
{
    var outlookServiceUrl = configuration["OutlookAddInnWebServiceURL"];
    if (string.IsNullOrWhiteSpace(outlookServiceUrl))
    {
        return Results.Problem("Configuration key 'OutlookAddInnWebServiceURL' is missing.");
    }

    var identity = WindowsIdentity.GetCurrent();

    try
    {
        var client = CreateSoapSampleClient(configuration, outlookServiceUrl);
        var result = await client.GetSanitarizationParametersByEmailAsync(email);
        return Results.Ok(new
        {
            ok = true,
            currentIdentity = identity?.Name,
            authenticationType = identity?.AuthenticationType,
            email,
            hasResult = result is not null
        });
    }
    catch (Exception ex)
    {
        return Results.Problem(title: ex.GetType().FullName, detail: ex.ToString(), extensions: new Dictionary<string, object?>
        {
            ["currentIdentity"] = identity?.Name,
            ["authenticationType"] = identity?.AuthenticationType,
            ["email"] = email
        });
    }
});

app.MapGet("/api/outlookproxy/getuserdata", async (HttpContext httpContext) =>
{
    var authorizationHeader = httpContext.Request.Headers.Authorization.ToString();
    if (!authorizationHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
    {
        return Results.Unauthorized();
    }

    var accessToken = authorizationHeader["Bearer ".Length..].Trim();
    if (string.IsNullOrWhiteSpace(accessToken))
    {
        return Results.Unauthorized();
    }

    using var httpClient = new HttpClient();
    httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
    httpClient.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

    using var response = await httpClient.GetAsync("https://www.googleapis.com/oauth2/v3/userinfo");
    var responseBody = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        return Results.Text(responseBody, "application/json", statusCode: (int)response.StatusCode);
    }

    using var document = JsonDocument.Parse(responseBody);
    var root = document.RootElement;

    var email = GetString(root, "email", "unknown.user@gmail.com");
    var displayName = GetString(root, "name", email);
    var givenName = GetString(root, "given_name", displayName.Split(' ', 2, StringSplitOptions.RemoveEmptyEntries)[0]);
    var surname = GetString(root, "family_name", "User");
    var locale = GetString(root, "locale", "en-US");
    var id = GetString(root, "sub", Guid.NewGuid().ToString());

    return Results.Ok(new
    {
        businessPhones = Array.Empty<string>(),
        displayName,
        givenName,
        jobTitle = (string?)null,
        mail = email,
        mobilePhone = (string?)null,
        officeLocation = (string?)null,
        preferredLanguage = locale,
        surname,
        userPrincipalName = email,
        id
    });
});

app.MapPost("/api/outlookproxy/AddNewReportTransactionExtExchangeDLP", async (
    IConfiguration configuration,
    AddNewReportParams requestBody) =>
{
    var outlookServiceUrl = configuration["OutlookAddInnWebServiceURL"];
    if (string.IsNullOrWhiteSpace(outlookServiceUrl))
    {
        return Results.Problem("Configuration key 'OutlookAddInnWebServiceURL' is missing.");
    }

    try
    {
        var client = CreateSoapClient(configuration, outlookServiceUrl);
        client.InnerChannel.OperationTimeout = new TimeSpan(0, 3, 0);

        var docParams = new XmlDocument();
        if (!string.IsNullOrWhiteSpace(requestBody.cltParams))
        {
            var normalizedClientParamsXml = NormalizeClientParamsXml(requestBody.cltParams);
            docParams.LoadXml(normalizedClientParamsXml);
        }

        var filesList = requestBody.files ?? Array.Empty<OutlookServiceConnector.File>();

        if (requestBody.sender is not null && !string.IsNullOrWhiteSpace(requestBody.SenderEmail))
        {
            requestBody.sender.DomainUser = $"{requestBody.SenderEmail}$FROM_ADD_IN$";
        }

        var request = new OutlookServiceConnector.AddNewReportTransactionExtExchangeDLPRequest(
            "37FF4DC5-FB08-4E8C-8D9F-00F127A29690",
            requestBody.sender,
            requestBody.recipients,
            filesList,
            requestBody.subject,
            requestBody.body,
            requestBody.counter,
            docParams.DocumentElement);

        var response = await client.AddNewReportTransactionExtExchangeDLPAsync(request);

        return Results.Ok(response.AddNewReportTransactionExtExchangeDLPResult);
    }
    catch (Exception ex)
    {
        return CreateSoapErrorResult(configuration, ex, "AddNewReportTransactionExtExchangeDLP");
    }
})
.WithName("AddNewReportTransactionExtExchangeDLP")
.WithTags("OutlookProxy");

app.MapPost("/api/outlookproxy/GetSanitarizationParamsByEmail", async (
    IConfiguration configuration,
    InitParams requestBody) =>
{
    var outlookServiceUrl = configuration["OutlookAddInnWebServiceURL"];
    if (string.IsNullOrWhiteSpace(outlookServiceUrl))
    {
        return Results.Problem("Configuration key 'OutlookAddInnWebServiceURL' is missing.");
    }

    if (string.IsNullOrWhiteSpace(requestBody.Email))
    {
        return Results.BadRequest(new { error = "Email is required." });
    }

    try
    {
        var client = CreateSoapSampleClient(configuration, outlookServiceUrl);
        var result = await client.GetSanitarizationParametersByEmailAsync(requestBody.Email);

        if (result?.ExtendedXMLParams is not null)
        {
            result.RowValue = Convert.ToBase64String(Encoding.UTF8.GetBytes(result.ExtendedXMLParams.OuterXml));
            result.ExtendedXMLParams = null;
        }

        return Results.Ok(result);
    }
    catch (Exception ex)
    {
        return CreateSoapErrorResult(configuration, ex, "GetSanitarizationParamsByEmail");
    }
})
.WithName("GetSanitarizationParamsByEmail")
.WithTags("OutlookProxy");

app.MapPost("/api/outlookproxy/SendLogToServer", async (
    IConfiguration configuration,
    SendLogParams requestBody) =>
{
    var outlookServiceUrl = configuration["OutlookAddInnWebServiceURL"];
    if (string.IsNullOrWhiteSpace(outlookServiceUrl))
    {
        return Results.Problem("Configuration key 'OutlookAddInnWebServiceURL' is missing.");
    }

    try
    {
        var client = CreateSoapClient(configuration, outlookServiceUrl);
        client.InnerChannel.OperationTimeout = new TimeSpan(0, 3, 0);

        var logJSONContent = System.Text.Json.JsonSerializer.Serialize(requestBody);
        var response = await client.SendLogToServerAsync(new OutlookServiceConnector.SendLogToServerRequest(string.Empty, logJSONContent));

        return Results.Ok(response.SendLogToServerResult);
    }
    catch (Exception ex)
    {
        return CreateSoapErrorResult(configuration, ex, "SendLogToServer");
    }
})
.WithName("SendLogToServer")
.WithTags("OutlookProxy");

app.Run();

static string NormalizeClientParamsXml(string clientParams)
{
    var trimmed = clientParams.Trim();
    if (string.IsNullOrWhiteSpace(trimmed))
    {
        return trimmed;
    }

    if (trimmed.StartsWith("<", StringComparison.Ordinal))
    {
        return trimmed;
    }

    try
    {
        var decoded = Encoding.UTF8.GetString(Convert.FromBase64String(trimmed)).Trim();
        if (decoded.StartsWith("<", StringComparison.Ordinal))
        {
            return decoded;
        }
    }
    catch
    {
        // Fall through and let the caller return a clean XML parsing error.
    }

    return trimmed;
}

static string GetSoapCredentialMode(IConfiguration configuration)
{
    var username = configuration["Soap:Username"];
    return string.IsNullOrWhiteSpace(username) ? "default" : "explicit";
}

static IResult CreateSoapErrorResult(IConfiguration configuration, Exception exception, string operation)
{
    var currentIdentity = WindowsIdentity.GetCurrent();
    var detail = exception.Message;

    if (exception is ProtocolException protocolException)
    {
        detail = protocolException.Message;
    }
    else if (exception is WebException webException)
    {
        detail = webException.Message;
    }

    return Results.Json(new
    {
        error = "SOAP downstream authentication failed",
        operation,
        soapCredentialMode = GetSoapCredentialMode(configuration),
        currentIdentity = currentIdentity?.Name,
        authenticationType = currentIdentity?.AuthenticationType,
        details = detail
    }, statusCode: StatusCodes.Status502BadGateway);
}

static void ApplySoapCredentials(IConfiguration configuration, System.ServiceModel.Description.ClientCredentials clientCredentials)
{
    var username = configuration["Soap:Username"];
    var password = configuration["Soap:Password"];
    var domain = configuration["Soap:Domain"];

    if (!string.IsNullOrWhiteSpace(username) && clientCredentials?.Windows is not null)
    {
        clientCredentials.Windows.ClientCredential = string.IsNullOrWhiteSpace(domain)
            ? new NetworkCredential(username, password)
            : new NetworkCredential(username, password, domain);
        clientCredentials.Windows.AllowedImpersonationLevel = System.Security.Principal.TokenImpersonationLevel.Impersonation;
        return;
    }

    if (clientCredentials?.Windows is not null)
    {
        clientCredentials.Windows.ClientCredential = CredentialCache.DefaultNetworkCredentials;
        clientCredentials.Windows.AllowedImpersonationLevel = System.Security.Principal.TokenImpersonationLevel.Impersonation;
    }
}

static ServiceReference1.OutlookAddInServiceSoapClient CreateSoapSampleClient(IConfiguration configuration, string outlookServiceUrl)
{
    var client = new ServiceReference1.OutlookAddInServiceSoapClient(
        ServiceReference1.OutlookAddInServiceSoapClient.EndpointConfiguration.OutlookAddInServiceSoap,
        outlookServiceUrl);

    ApplySoapCredentials(configuration, client.ClientCredentials);
    return client;
}

static OutlookServiceConnector.OutlookAddInServiceSoapClient CreateSoapClient(IConfiguration configuration, string outlookServiceUrl)
{
    var binding = new BasicHttpBinding
    {
        MaxBufferSize = int.MaxValue,
        MaxReceivedMessageSize = int.MaxValue,
        ReaderQuotas = XmlDictionaryReaderQuotas.Max,
        AllowCookies = true,
        UseDefaultWebProxy = true
    };

    var client = new OutlookServiceConnector.OutlookAddInServiceSoapClient(
        binding,
        new EndpointAddress(outlookServiceUrl));

    ApplySoapCredentials(configuration, client.ClientCredentials);
    return client;
}

public class AddNewReportParams
{
    public OutlookServiceConnector.Person? sender { get; set; }
    public OutlookServiceConnector.Person[]? recipients { get; set; }
    public OutlookServiceConnector.File[]? files { get; set; }
    public string? subject { get; set; }
    public string? body { get; set; }
    public int counter { get; set; }
    public string? cltParams { get; set; }
    public string? SenderEmail { get; set; }
    public string? Token { get; set; }
    public string? ItemID { get; set; }
}

public record InitParams(string Email, string Token, string ItemID);

public class SendLogParams
{
    public string? Email { get; set; }
    public LogEntry[]? LogContent { get; set; }
    public string? Token { get; set; }
    public string? ItemID { get; set; }
}

public class LogEntry
{
    public string? Message { get; set; }
    public string? Level { get; set; }
    public DateTime Timestamp { get; set; }
}


