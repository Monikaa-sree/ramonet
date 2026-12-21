using System.ComponentModel.DataAnnotations;

namespace RAMONET.API.Dtos;

// What the browser sends to add an event (message, highlight, decision...).
public class CreateEventRequest
{
    [Required]
    public string Type { get; set; } = string.Empty;

    [Required, StringLength(2000, MinimumLength = 1)]
    public string Text { get; set; } = string.Empty;

    public int? PageId { get; set; }
    public int? BlockIndex { get; set; }
}

// What the browser receives: from the REST list AND from the live SignalR "EventAdded" message.
public class EventDto
{
    public long Id { get; set; }
    public int RoomId { get; set; }
    public int UserId { get; set; }
    public string UserName { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
    public int? PageId { get; set; }
    public int? BlockIndex { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}
