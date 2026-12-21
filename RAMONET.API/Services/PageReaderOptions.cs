namespace RAMONET.API.Services;

// Settings for the page reader. Bound from the "PageReader" section of appsettings.json.
public class PageReaderOptions
{
    // Only these sites (and their sub-domains) may be fetched.
    public string[] AllowedHosts { get; set; } = [];
    public int MaxBytes { get; set; } = 1_500_000;     // largest page we will download
    public int TimeoutSeconds { get; set; } = 10;
    public int MaxRedirects { get; set; } = 3;
}
