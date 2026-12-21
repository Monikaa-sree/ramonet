using System.ComponentModel.DataAnnotations;

namespace RAMONET.API.Dtos;

// What the user sends to open a page in the room.
public class LoadPageRequest
{
    [Required, MaxLength(500)]
    public string Url { get; set; } = string.Empty;
}

// Share a link to ANY site (the server does not download it).
public class ShareLinkRequest
{
    [Required, MaxLength(500)]
    public string Url { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Title { get; set; }
}

// One paragraph / heading / list item of the reader view.
// Index is the block number everyone uses to highlight the same text.
public class PageBlockDto
{
    public int Index { get; set; }
    public string Tag { get; set; } = "p";      // p, h1..h6, li, blockquote, pre
    public string Text { get; set; } = string.Empty;
}

public class PageDto
{
    public int Id { get; set; }
    public string Url { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public List<PageBlockDto> Blocks { get; set; } = new();
    public DateTime FetchedAtUtc { get; set; }
}
