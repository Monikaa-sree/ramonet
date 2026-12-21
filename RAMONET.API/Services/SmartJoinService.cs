using Microsoft.EntityFrameworkCore;
using RAMONET.API.Data;
using RAMONET.API.Dtos;
using RAMONET.API.Entities;

namespace RAMONET.API.Services;

// Builds the Smart Join briefing. Plain, deterministic rules: the same events always
// give the same briefing. No AI, no randomness.
public class SmartJoinService
{
    private static readonly string[] Keywords = { "because", "problem", "should", "agree", "recommend" };

    private const int MaxDiscussionItems = 5;
    private const int MaxQuestions = 5;
    private const int MinTextLength = 15;          // shorter chat lines are noise ("ok", "hi")
    private const int LongTextLength = 60;         // longer lines usually carry more content
    private static readonly TimeSpan HighlightWindow = TimeSpan.FromMinutes(10);

    private readonly RamonetDbContext _db;

    public SmartJoinService(RamonetDbContext db)
    {
        _db = db;
    }

    private record Row(long Id, string Type, string Text, int? PageId, DateTime At, string UserName);

    public async Task<SmartJoinDto> BuildAsync(int roomId)
    {
        // 1. Load every event of the room in order, and remember where the briefing ends.
        var rows = await _db.SessionEvents
            .Where(e => e.RoomId == roomId)
            .OrderBy(e => e.Id)
            .Select(e => new Row(e.Id, e.Type, e.Text, e.PageId, e.CreatedAtUtc, e.User!.DisplayName))
            .ToListAsync();

        var cutoff = rows.Count == 0 ? 0 : rows[^1].Id;

        // 2. Pages visited, with the highlights made on each.
        var highlights = rows.Where(r => r.Type == EventTypes.Highlight).ToList();
        var visited = rows
            .Where(r => r.Type == EventTypes.Navigate && r.PageId != null)
            .GroupBy(r => r.PageId)
            .Select(g => g.First())
            .ToList();

        var pages = visited
            .Select(nav => new SmartJoinPageDto
            {
                Title = nav.Text,
                Highlights = highlights
                    .Where(h => h.PageId == nav.PageId)
                    .Select(h => h.Text)
                    .Distinct()
                    .ToList(),
            })
            .ToList();

        // Highlights that belong to no known page are grouped under one shared page.
        var knownPageIds = visited.Select(v => v.PageId).ToHashSet();
        var loose = highlights
            .Where(h => h.PageId == null || !knownPageIds.Contains(h.PageId))
            .Select(h => h.Text)
            .Distinct()
            .ToList();
        if (loose.Count > 0)
            pages.Add(new SmartJoinPageDto { Title = "Shared page", Highlights = loose });

        // 3. Decisions: all of them, oldest first.
        var decisions = rows
            .Where(r => r.Type == EventTypes.Decision)
            .Select(ToItem)
            .ToList();

        // 4. Key discussion: score messages and observations, keep the best few, show in time order.
        var discussion = rows
            .Where(r => (r.Type == EventTypes.Message || r.Type == EventTypes.Observation)
                        && r.Text.Trim().Length >= MinTextLength)
            .Select(r => new { Row = r, Score = Score(r, highlights) })
            .Where(x => x.Score > 0)
            .OrderByDescending(x => x.Score)
            .ThenByDescending(x => x.Row.Id)
            .Take(MaxDiscussionItems)
            .OrderBy(x => x.Row.Id)
            .Select(x => ToItem(x.Row))
            .ToList();

        // 5. Open questions: the latest few.
        var questions = rows
            .Where(r => r.Type == EventTypes.Question)
            .TakeLast(MaxQuestions)
            .Select(ToItem)
            .ToList();

        // 6. Tasks that are not done yet.
        var pending = await _db.TaskItems
            .Where(t => t.RoomId == roomId && !t.IsDone)
            .OrderBy(t => t.Id)
            .Select(t => t.Title)
            .ToListAsync();

        // 7. A headline built from a fixed template.
        var headline =
            $"{Plural(pages.Count, "page")} visited, {Plural(highlights.Count, "highlight")}, " +
            $"{Plural(decisions.Count, "decision")}, {Plural(pending.Count, "open task")}.";

        return new SmartJoinDto
        {
            Headline = headline,
            CutoffEventId = cutoff,
            Pages = pages,
            Decisions = decisions,
            Discussion = discussion,
            OpenQuestions = questions,
            PendingTasks = pending,
        };
    }

    // Score of one chat line. Observations count most; discussion about something
    // that was just highlighted counts too.
    private static int Score(Row r, List<Row> highlights)
    {
        var score = 0;
        if (r.Type == EventTypes.Observation) score += 3;

        if (Keywords.Any(k => r.Text.Contains(k, StringComparison.OrdinalIgnoreCase)))
            score += 2;

        if (highlights.Any(h => r.At >= h.At && r.At - h.At <= HighlightWindow))
            score += 2;

        if (r.Text.Length > LongTextLength) score += 1;
        return score;
    }

    private static SmartJoinItemDto ToItem(Row r) => new() { Text = r.Text, UserName = r.UserName };

    private static string Plural(int n, string word) => $"{n} {word}{(n == 1 ? "" : "s")}";
}
