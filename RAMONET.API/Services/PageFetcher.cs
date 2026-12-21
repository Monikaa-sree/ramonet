using System.Net;
using Microsoft.Extensions.Options;

namespace RAMONET.API.Services;

// A problem with a page we were asked to open. The message is safe to show the user.
public class PageFetchException : Exception
{
    public PageFetchException(string message) : base(message) { }
}

// Downloads a web page safely. SSRF protection:
//  1. only http/https, standard ports, no user:password in the address
//  2. host must be on the allowlist (appsettings.json -> PageReader:AllowedHosts)
//  3. redirects are followed by us, and every hop is checked again
//  4. the connection itself only goes to public IPs (see SsrfGuard)
//  5. size limit, timeout, HTML only
public class PageFetcher
{
    private readonly HttpClient _http;
    private readonly PageReaderOptions _options;

    public PageFetcher(IHttpClientFactory factory, IOptions<PageReaderOptions> options)
    {
        _http = factory.CreateClient("PageReader");
        _options = options.Value;
    }

    public Uri ValidateUrl(string? raw)
    {
        if (!Uri.TryCreate(raw?.Trim(), UriKind.Absolute, out var uri))
            throw new PageFetchException("That is not a valid web address.");

        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            throw new PageFetchException("Only http and https addresses are allowed.");

        if (!string.IsNullOrEmpty(uri.UserInfo))
            throw new PageFetchException("Addresses with a user name or password are not allowed.");

        if (!uri.IsDefaultPort)
            throw new PageFetchException("Only standard web ports are allowed.");

        if (!IsAllowedHost(uri.Host))
            throw new PageFetchException($"{uri.Host} is not on the allowed sites list. Use Share link to share it as a link.");

        return uri;
    }

    // For "Share link": ANY public website may be shared as a link, because the server never
    // downloads it. We still refuse unsafe targets (Privacy Guardian): not http/https,
    // user:password, odd ports, localhost / internal names, private or local IP addresses.
    public Uri ValidateLink(string? raw)
    {
        if (!Uri.TryCreate(raw?.Trim(), UriKind.Absolute, out var uri))
            throw new PageFetchException("That is not a valid web address.");

        if (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps)
            throw new PageFetchException("Only http and https addresses can be shared.");

        if (!string.IsNullOrEmpty(uri.UserInfo))
            throw new PageFetchException("Addresses with a user name or password are not allowed.");

        if (!uri.IsDefaultPort)
            throw new PageFetchException("Only standard web ports are allowed.");

        var host = uri.Host;
        var isIp = IPAddress.TryParse(host.Trim('[', ']'), out var ip);
        var internalName = host.Equals("localhost", StringComparison.OrdinalIgnoreCase)
                           || host.EndsWith(".localhost", StringComparison.OrdinalIgnoreCase)
                           || host.EndsWith(".local", StringComparison.OrdinalIgnoreCase)
                           || host.EndsWith(".internal", StringComparison.OrdinalIgnoreCase)
                           || (!isIp && !host.Contains('.'));

        if (internalName || (isIp && !SsrfGuard.IsPublic(ip!)))
            throw new PageFetchException("Local and private addresses cannot be shared.");

        if (uri.AbsoluteUri.Length > 500)
            throw new PageFetchException("That address is too long.");

        return uri;
    }

    private bool IsAllowedHost(string host) =>
        _options.AllowedHosts.Any(a =>
            host.Equals(a, StringComparison.OrdinalIgnoreCase) ||
            host.EndsWith("." + a, StringComparison.OrdinalIgnoreCase));

    public async Task<(Uri FinalUri, byte[] Bytes)> FetchAsync(Uri start, CancellationToken ct)
    {
        var uri = start;

        for (var hop = 0; hop <= _options.MaxRedirects; hop++)
        {
            HttpResponseMessage response;
            try
            {
                using var request = new HttpRequestMessage(HttpMethod.Get, uri);
                request.Headers.Accept.ParseAdd("text/html,application/xhtml+xml");
                response = await _http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);
            }
            catch (HttpRequestException)
            {
                throw new PageFetchException("Could not reach that page.");
            }
            catch (TaskCanceledException) when (!ct.IsCancellationRequested)
            {
                throw new PageFetchException("The page took too long to respond.");
            }

            using (response)
            {
                var status = (int)response.StatusCode;
                if (status is >= 300 and < 400 && response.Headers.Location is { } location)
                {
                    // Re-check the new address exactly like the first one.
                    uri = ValidateUrl(new Uri(uri, location).AbsoluteUri);
                    continue;
                }

                if (!response.IsSuccessStatusCode)
                    throw new PageFetchException($"The site answered with status {status}.");

                var type = response.Content.Headers.ContentType?.MediaType;
                if (type is not ("text/html" or "application/xhtml+xml"))
                    throw new PageFetchException("That address is not a web page.");

                return (uri, await ReadLimitedAsync(response, ct));
            }
        }

        throw new PageFetchException("The page redirected too many times.");
    }

    private async Task<byte[]> ReadLimitedAsync(HttpResponseMessage response, CancellationToken ct)
    {
        using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        cts.CancelAfter(TimeSpan.FromSeconds(_options.TimeoutSeconds));

        try
        {
            await using var stream = await response.Content.ReadAsStreamAsync(cts.Token);
            using var ms = new MemoryStream();
            var buffer = new byte[16 * 1024];
            int read;
            while ((read = await stream.ReadAsync(buffer, cts.Token)) > 0)
            {
                ms.Write(buffer, 0, read);
                if (ms.Length > _options.MaxBytes)
                    throw new PageFetchException("That page is too large to open.");
            }
            return ms.ToArray();
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new PageFetchException("The page took too long to download.");
        }
    }
}
