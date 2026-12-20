namespace RAMONET.API.Entities;

// A web page opened in a room, saved as plain text blocks (reader view). Table: Pages
public class SharedPage
{
    public int Id { get; set; }
    public int RoomId { get; set; }
    public Room? Room { get; set; }
    public string Url { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string BlocksJson { get; set; } = "[]";  // list of text paragraphs, stored as JSON
    public string LinksJson { get; set; } = "[]";   // allowed links found on the page
    public DateTime FetchedAtUtc { get; set; } = DateTime.UtcNow;
}
