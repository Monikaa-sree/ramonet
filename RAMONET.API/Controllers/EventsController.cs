using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RAMONET.API.Data;
using RAMONET.API.Dtos;
using RAMONET.API.Entities;
using RAMONET.API.Services;

namespace RAMONET.API.Controllers;

[ApiController]
[Authorize]
[Route("api/rooms/{roomId:int}/events")]
public class EventsController : ControllerBase
{
    private readonly RamonetDbContext _db;
    private readonly EventService _events;

    public EventsController(RamonetDbContext db, EventService events)
    {
        _db = db;
        _events = events;
    }

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // GET /api/rooms/5/events?afterId=0  -> history (or "what I missed" after a reconnect)
    [HttpGet]
    public async Task<ActionResult<List<EventDto>>> List(int roomId, [FromQuery] long afterId = 0)
    {
        if (!await _events.IsMemberAsync(roomId, CurrentUserId))
            return NotFound();

        var rows = await _db.SessionEvents
            .Where(e => e.RoomId == roomId && e.Id > afterId)
            .OrderBy(e => e.Id)
            .Take(500)
            .Select(e => new { Event = e, UserName = e.User!.DisplayName })
            .ToListAsync();

        return Ok(rows.Select(r => EventService.ToDto(r.Event, r.UserName)).ToList());
    }

    // POST /api/rooms/5/events  -> add a message, observation, question, decision or highlight
    [HttpPost]
    public async Task<ActionResult<EventDto>> Create(int roomId, CreateEventRequest request)
    {
        var userId = CurrentUserId;
        if (!await _events.IsMemberAsync(roomId, userId))
            return NotFound();

        // Users may only create these types. The server creates MemberJoined, TaskAdded, etc. itself.
        if (!EventTypes.UserCreatable.Contains(request.Type))
            return BadRequest(new { message = "That event type is not allowed." });

        var text = request.Text.Trim();
        if (text.Length == 0)
            return BadRequest(new { message = "Text cannot be empty." });

        var dto = await _events.AddAsync(roomId, userId, request.Type, text, request.PageId, request.BlockIndex);
        return Ok(dto);
    }
}
