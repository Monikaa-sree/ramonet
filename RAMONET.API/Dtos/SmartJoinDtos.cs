namespace RAMONET.API.Dtos;

// The Smart Join briefing for someone who just joined.
// Built by fixed rules from the room's saved events. It is NOT AI.
public class SmartJoinDto
{
    public string Headline { get; set; } = string.Empty;

    // Newest event the briefing covers. Everything after this id arrives live.
    public long CutoffEventId { get; set; }

    public List<SmartJoinPageDto> Pages { get; set; } = new();
    public List<SmartJoinItemDto> Decisions { get; set; } = new();
    public List<SmartJoinItemDto> Discussion { get; set; } = new();
    public List<SmartJoinItemDto> OpenQuestions { get; set; } = new();
    public List<string> PendingTasks { get; set; } = new();
}

public class SmartJoinPageDto
{
    public string Title { get; set; } = string.Empty;
    public List<string> Highlights { get; set; } = new();
}

public class SmartJoinItemDto
{
    public string Text { get; set; } = string.Empty;
    public string UserName { get; set; } = string.Empty;
}
