using System.Net;
using System.Net.Http;
using System.Net.Sockets;

namespace RAMONET.API.Services;

// SSRF protection, layer 2. (Layer 1 is the allowlist in PageFetcher.)
// Even an allowed name must resolve to a PUBLIC internet address, never to this
// machine or a private network. We check the IP at the moment we connect, and then
// connect to exactly that IP, so a name cannot change its answer between check and use.
public static class SsrfGuard
{
    public static bool IsPublic(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();

        if (IPAddress.IsLoopback(ip) || ip.Equals(IPAddress.Any) || ip.Equals(IPAddress.IPv6Any))
            return false;

        if (ip.AddressFamily == AddressFamily.InterNetwork)
        {
            var b = ip.GetAddressBytes();
            return !(b[0] == 0                                   // 0.0.0.0/8
                  || b[0] == 10                                  // 10.0.0.0/8 private
                  || (b[0] == 100 && b[1] >= 64 && b[1] <= 127)  // 100.64.0.0/10 shared
                  || (b[0] == 169 && b[1] == 254)                // link-local, cloud metadata
                  || (b[0] == 172 && b[1] >= 16 && b[1] <= 31)   // 172.16.0.0/12 private
                  || (b[0] == 192 && b[1] == 168)                // 192.168.0.0/16 private
                  || (b[0] == 192 && b[1] == 0 && b[2] == 0)     // 192.0.0.0/24
                  || (b[0] == 198 && (b[1] == 18 || b[1] == 19)) // benchmarking
                  || b[0] >= 224);                               // multicast and reserved
        }

        if (ip.AddressFamily == AddressFamily.InterNetworkV6)
        {
            if (ip.IsIPv6LinkLocal || ip.IsIPv6SiteLocal || ip.IsIPv6Multicast) return false;
            var b = ip.GetAddressBytes();
            return (b[0] & 0xFE) != 0xFC;                        // fc00::/7 unique local
        }

        return false;
    }

    // Plugged into HttpClient: resolves the name, keeps only public IPs, connects to those.
    public static async ValueTask<Stream> ConnectAsync(
        SocketsHttpConnectionContext context, CancellationToken ct)
    {
        var addresses = await Dns.GetHostAddressesAsync(context.DnsEndPoint.Host, ct);
        var safe = addresses.Where(IsPublic).ToArray();
        if (safe.Length == 0)
            throw new HttpRequestException("Blocked: that address is not a public internet address.");

        var socket = new Socket(SocketType.Stream, ProtocolType.Tcp) { NoDelay = true };
        try
        {
            await socket.ConnectAsync(safe, context.DnsEndPoint.Port, ct);
            return new NetworkStream(socket, ownsSocket: true);
        }
        catch
        {
            socket.Dispose();
            throw;
        }
    }
}
