using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using RAMONET.API.Data;
using RAMONET.API.Dtos;
using RAMONET.API.Entities;
using RAMONET.API.Hubs;

namespace RAMONET.API.Services;

// The ONE place that saves an event and announces it to everyone in the room.
// Save + broadcast happen together inside a lock, so every browser receives events
// in the same order they were saved (the database Id order).
public class EventService
{
    private static readonly SemaphoreSlim Gate = new(1, 1);

    private readonly RamonetDbContext _db;
    private readonly IHubContext<RoomHub> _hub;

    public EventService(RamonetDbContext db, IHubContext<RoomHub> hub)
    {
        _db = db;
        _hub = hub;
    }

    public Task<bool> IsMemberAsync(int roomId, int userId) =>
        _db.RoomMembers.AnyAsync(m => m.RoomId == roomId && m.UserId == userId);

    public async Task<EventDto> AddAsync(
        int roomId, int userId, string type, string text, int? pageId = null, int? blockIndex = null)
    {
        await Gate.WaitAsync();
        try
        {
            var entity = new SessionEvent
            {
                RoomId = roomId,
                UserId = userId,
                Type = type,
                Text = text,
                PageId = pageId,
                BlockIndex = blockIndex,
            };
            _db.SessionEvents.Add(entity);
            await _db.SaveChangesAsync();

            var userName = await _db.Users
                .Where(u => u.Id == userId)
                .Select(u => u.DisplayName)
                .FirstAsync();

            var dto = ToDto(entity, userName);
            await _hub.Clients.Group(RoomHub.GroupName(roomId)).SendAsync("EventAdded", dto);
            return dto;
        }
        finally
        {
            Gate.Release();
        }
    }

    public static EventDto ToDto(SessionEvent e, string userName) => new()
    {
        Id = e.Id,
        RoomId = e.RoomId,
        UserId = e.UserId,
        UserName = userName,
        Type = e.Type,
        Text = e.Text,
        PageId = e.PageId,
        BlockIndex = e.BlockIndex,
        // The database returns UTC times without a "Z". Mark them, so browsers read them correctly.
        CreatedAtUtc = DateTime.SpecifyKind(e.CreatedAtUtc, DateTimeKind.Utc),
    };
}
