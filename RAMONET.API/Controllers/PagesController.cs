using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RAMONET.API.Data;
using RAMONET.API.Dtos;
using RAMONET.API.Entities;
using RAMONET.API.Services;

namespace RAMONET.API.Controllers;

// Open a web page in a room (reader view) and read it back.
// Opening a page also creates a Navigate event, so every browser in the room
// (and Smart Join) learns about it through the normal SignalR path.
[ApiController]
[Authorize]
[Route("api/rooms/{roomId:int}/pages")]
public class PagesController : ControllerBase
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly RamonetDbContext _db;
    private readonly EventService _events;
    private readonly PageFetcher _fetcher;

    public PagesController(RamonetDbContext db, EventService events, PageFetcher fetcher)
    {
        _db = db;
        _events = events;
        _fetcher = fetcher;
    }

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // POST /api/rooms/1/pages   { "url": "https://en.wikipedia.org/wiki/WebSocket" }
    [HttpPost]
    public async Task<ActionResult<PageDto>> Load(int roomId, LoadPageRequest request, CancellationToken ct)
    {
        if (!await _events.IsMemberAsync(roomId, CurrentUserId))
            return NotFound();

        try
        {
            var requested = _fetcher.ValidateUrl(request.Url);

            // The same page in the same room is stored once, so everyone reads identical text.
            var page = await FindAsync(roomId, requested.AbsoluteUri, ct);

            if (page is null)
            {
                var (finalUri, bytes) = await _fetcher.FetchAsync(requested, ct);
                var finalUrl = finalUri.AbsoluteUri;
                if (finalUrl.Length > 500)
                    throw new PageFetchException("That address is too long.");

                page = await FindAsync(roomId, finalUrl, ct);
                if (page is null)
                {
                    var (title, blocks) = PageExtractor.Extract(bytes, finalUri.Host);
                    page = new SharedPage
                    {
                        RoomId = roomId,
                        Url = finalUrl,
                        Title = title,
                        BlocksJson = JsonSerializer.Serialize(blocks, Json),
                        LinksJson = "[]",
                        FetchedAtUtc = DateTime.UtcNow,
                    };
                    _db.Pages.Add(page);
                    try
                    {
                        await _db.SaveChangesAsync(ct);
                    }
                    catch (DbUpdateException)
                    {
                        // Two people opened the same new page at the same moment. Use the stored one.
                        _db.Entry(page).State = EntityState.Detached;
                        page = await FindAsync(roomId, finalUrl, ct)
                               ?? throw new PageFetchException("Could not save that page.");
                    }
                }
            }

            await _events.AddAsync(roomId, CurrentUserId, EventTypes.Navigate, page.Title, page.Id);
            return Ok(ToDto(page));
        }
        catch (PageFetchException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // POST /api/rooms/1/pages/link   { "url": "https://www.flipkart.com/...", "title": "optional" }
    // Shares a link to any public site. NOTHING is downloaded, so there is no server-side request.
    // It is stored as a page without text blocks; everyone sees a link card, and Smart Join lists it.
    [HttpPost("link")]
    public async Task<ActionResult<PageDto>> ShareLink(int roomId, ShareLinkRequest request, CancellationToken ct)
    {
        if (!await _events.IsMemberAsync(roomId, CurrentUserId))
            return NotFound();

        try
        {
            var uri = _fetcher.ValidateLink(request.Url);
            var url = uri.AbsoluteUri;

            var page = await FindAsync(roomId, url, ct);
            if (page is null)
            {
                var title = string.IsNullOrWhiteSpace(request.Title) ? uri.Host : request.Title.Trim();
                page = new SharedPage
                {
                    RoomId = roomId,
                    Url = url,
                    Title = title,
                    BlocksJson = "[]",
                    LinksJson = "[]",
                    FetchedAtUtc = DateTime.UtcNow,
                };
                _db.Pages.Add(page);
                try
                {
                    await _db.SaveChangesAsync(ct);
                }
                catch (DbUpdateException)
                {
                    _db.Entry(page).State = EntityState.Detached;
                    page = await FindAsync(roomId, url, ct)
                           ?? throw new PageFetchException("Could not save that link.");
                }
            }

            await _events.AddAsync(roomId, CurrentUserId, EventTypes.Navigate, page.Title, page.Id);
            return Ok(ToDto(page));
        }
        catch (PageFetchException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // GET /api/rooms/1/pages/3
    [HttpGet("{pageId:int}")]
    public async Task<ActionResult<PageDto>> Get(int roomId, int pageId, CancellationToken ct)
    {
        if (!await _events.IsMemberAsync(roomId, CurrentUserId))
            return NotFound();

        var page = await _db.Pages.FirstOrDefaultAsync(p => p.Id == pageId && p.RoomId == roomId, ct);
        return page is null ? NotFound() : Ok(ToDto(page));
    }

    private Task<SharedPage?> FindAsync(int roomId, string url, CancellationToken ct) =>
        _db.Pages.FirstOrDefaultAsync(p => p.RoomId == roomId && p.Url == url, ct);

    private static PageDto ToDto(SharedPage p) => new()
    {
        Id = p.Id,
        Url = p.Url,
        Title = p.Title,
        Blocks = JsonSerializer.Deserialize<List<PageBlockDto>>(p.BlocksJson, Json) ?? new(),
        FetchedAtUtc = DateTime.SpecifyKind(p.FetchedAtUtc, DateTimeKind.Utc),
    };
}
