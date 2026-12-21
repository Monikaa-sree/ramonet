namespace RAMONET.API.Entities;

// Everything that happens in a room is one event: a message, a highlight, a decision...
// Table: SessionEvents. The Id counts up, so it is also the order of events.
// Smart Join reads these rows to build the briefing.
public class SessionEvent
{
    public long Id { get; set; }
    public int RoomId { get; set; }
    public Room? Room { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public string Type { get; set; } = string.Empty;   // see EventTypes below
    public string Text { get; set; } = string.Empty;
    public int? PageId { get; set; }                   // which page, if any
    public SharedPage? Page { get; set; }
    public int? BlockIndex { get; set; }               // which paragraph (for highlights)
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public static class EventTypes
{
    public const string MemberJoined = "MemberJoined";
    public const string Navigate = "Navigate";
    public const string Highlight = "Highlight";
    public const string Message = "Message";
    public const string Observation = "Observation";
    public const string Question = "Question";
    public const string Decision = "Decision";
    public const string TaskAdded = "TaskAdded";
    public const string TaskCompleted = "TaskCompleted";
    public const string TaskReopened = "TaskReopened";
    public const string ScreenShareStarted = "ScreenShareStarted";
    public const string ScreenShareStopped = "ScreenShareStopped";

    // Types a user may send directly. The server creates the others itself.
    public static readonly string[] UserCreatable =
        { Message, Observation, Question, Decision, Highlight };
}
