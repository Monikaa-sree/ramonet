using System.Text.RegularExpressions;
using HtmlAgilityPack;
using RAMONET.API.Dtos;

namespace RAMONET.API.Services;

// Turns downloaded HTML into the "reader view": a title and a list of plain-text blocks.
// Scripts, styles, menus, forms and tables are thrown away. We keep ONLY text,
// so Angular never has to render untrusted HTML.
public static class PageExtractor
{
    private static readonly HashSet<string> RemoveTags = new(StringComparer.OrdinalIgnoreCase)
    {
        "script", "style", "noscript", "svg", "iframe", "template",
        "nav", "footer", "aside", "form", "button", "select", "table",
    };

    private static readonly string[] RemoveClasses =
        { "mw-editsection", "reference", "noprint", "navbox", "mw-empty-elt", "catlinks", "mw-authority-control" };

    private static readonly HashSet<string> BlockTags = new(StringComparer.OrdinalIgnoreCase)
    {
        "h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "blockquote", "pre",
    };

    private const int MinBlocks = 3;
    private const int MaxBlocks = 120;
    private const int MaxBlockLength = 800;

    public static (string Title, List<PageBlockDto> Blocks) Extract(byte[] bytes, string fallbackTitle)
    {
        var doc = new HtmlDocument();
        using (var ms = new MemoryStream(bytes))
            doc.Load(ms, true);

        var title = Clean(doc.DocumentNode.SelectSingleNode("//title")?.InnerText ?? "");
        if (title.Length == 0) title = fallbackTitle;
        if (title.Length > 300) title = title[..300];

        var junk = doc.DocumentNode.Descendants()
            .Where(n => n.NodeType == HtmlNodeType.Comment || RemoveTags.Contains(n.Name) || HasJunkClass(n))
            .ToList();
        foreach (var n in junk) n.Remove();

        var root = doc.DocumentNode.SelectSingleNode("//main")
                   ?? doc.DocumentNode.SelectSingleNode("//article")
                   ?? doc.DocumentNode.SelectSingleNode("//*[@id='mw-content-text']")
                   ?? doc.DocumentNode.SelectSingleNode("//body")
                   ?? doc.DocumentNode;

        var blocks = new List<PageBlockDto>();
        foreach (var n in root.Descendants().Where(n => BlockTags.Contains(n.Name)))
        {
            // Keep only the innermost blocks, so text is never repeated.
            if (n.Descendants().Any(d => BlockTags.Contains(d.Name))) continue;

            var text = Clean(n.InnerText);
            var isHeading = n.Name.Length == 2 && n.Name[0] == 'h';
            var minLength = isHeading ? 2 : n.Name == "pre" ? 5 : 20;
            if (text.Length < minLength) continue;
            if (text.Length > MaxBlockLength) text = text[..MaxBlockLength] + "…";

            blocks.Add(new PageBlockDto { Index = blocks.Count, Tag = n.Name, Text = text });
            if (blocks.Count >= MaxBlocks) break;
        }

        // Pages built by JavaScript arrive almost empty. Refuse them instead of saving junk.
        if (blocks.Count < MinBlocks)
            throw new PageFetchException("No readable text was found on that page (it probably needs JavaScript to show its content).");

        return (title, blocks);
    }

    private static bool HasJunkClass(HtmlNode n)
    {
        // Elements the site itself hides (messages shown only in special cases).
        if (n.Attributes.Contains("hidden")) return true;

        var cls = n.GetAttributeValue("class", "");
        return cls.Length > 0 &&
               (RemoveClasses.Any(c => cls.Contains(c, StringComparison.OrdinalIgnoreCase)) ||
                cls.Contains("is-hidden", StringComparison.OrdinalIgnoreCase));
    }

    private static string Clean(string s) =>
        Regex.Replace(HtmlEntity.DeEntitize(s), @"\s+", " ").Trim();
}
