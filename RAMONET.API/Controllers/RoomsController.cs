using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RAMONET.API.Data;
using RAMONET.API.Dtos;
using RAMONET.API.Entities;
using RAMONET.API.Services;

namespace RAMONET.API.Controllers;

// [Authorize] = every endpoint here needs a valid JWT. No token -> 401.
[ApiController]
[Authorize]
[Route("api/rooms")]
public class RoomsController : ControllerBase
{
    // Letters and digits without look-alikes (no 0/O, 1/I).
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private readonly RamonetDbContext _db;
    private readonly EventService _events;

    public RoomsController(RamonetDbContext db, EventService events)
    {
        _db = db;
        _events = events;
    }

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private string CurrentUserName => User.FindFirstValue(ClaimTypes.Name) ?? "Someone";

    // GET /api/rooms  -> rooms I belong to
    [HttpGet]
    public async Task<ActionResult<List<RoomDto>>> List()
    {
        var userId = CurrentUserId;
        var rooms = await _db.RoomMembers
            .Where(m => m.UserId == userId)
            .Select(m => new RoomDto
            {
                Id = m.RoomId,
                Name = m.Room!.Name,
                JoinCode = m.Room.JoinCode,
                Role = m.Role,
                MemberCount = _db.RoomMembers.Count(x => x.RoomId == m.RoomId),
            })
            .OrderByDescending(r => r.Id)
            .ToListAsync();

        return Ok(rooms);
    }

    // GET /api/rooms/5  -> one room, only if I am a member
    [HttpGet("{roomId:int}")]
    public async Task<ActionResult<RoomDto>> Get(int roomId)
    {
        var dto = await FindMyRoom(roomId, CurrentUserId);
        // 404 (not 403) so outsiders cannot even learn that the room exists.
        return dto is null ? NotFound() : Ok(dto);
    }

    // POST /api/rooms  -> create a room, I become its Owner
    [HttpPost]
    public async Task<ActionResult<RoomDto>> Create(CreateRoomRequest request)
    {
        var userId = CurrentUserId;

        var room = new Room
        {
            Name = request.Name.Trim(),
            OwnerId = userId,
            JoinCode = await GenerateUniqueCodeAsync(),
        };

        _db.Rooms.Add(room);
        _db.RoomMembers.Add(new RoomMember { Room = room, UserId = userId, Role = Roles.Owner });
        _db.SessionEvents.Add(JoinedEvent(room, userId));
        await _db.SaveChangesAsync();

        return Ok(await FindMyRoom(room.Id, userId));
    }

    // POST /api/rooms/join  -> join with the 6-letter code, I become a Member
    [HttpPost("join")]
    public async Task<ActionResult<RoomDto>> Join(JoinRoomRequest request)
    {
        var userId = CurrentUserId;
        var code = request.JoinCode.Trim().ToUpperInvariant();

        var room = await _db.Rooms.FirstOrDefaultAsync(r => r.JoinCode == code);
        if (room is null)
            return NotFound(new { message = "No room has that code." });

        var alreadyMember = await _db.RoomMembers
            .AnyAsync(m => m.RoomId == room.Id && m.UserId == userId);

        if (!alreadyMember)
        {
            _db.RoomMembers.Add(new RoomMember { RoomId = room.Id, UserId = userId, Role = Roles.Member });
            await _db.SaveChangesAsync();

            // Saves the event AND tells everyone already in the room, live.
            await _events.AddAsync(room.Id, userId, EventTypes.MemberJoined, $"{CurrentUserName} joined the room");
        }

        return Ok(await FindMyRoom(room.Id, userId));
    }

    private SessionEvent JoinedEvent(Room room, int userId) => new()
    {
        Room = room,
        UserId = userId,
        Type = EventTypes.MemberJoined,
        Text = $"{CurrentUserName} joined the room",
    };

    private Task<RoomDto?> FindMyRoom(int roomId, int userId) =>
        _db.RoomMembers
            .Where(m => m.RoomId == roomId && m.UserId == userId)
            .Select(m => new RoomDto
            {
                Id = m.RoomId,
                Name = m.Room!.Name,
                JoinCode = m.Room.JoinCode,
                Role = m.Role,
                MemberCount = _db.RoomMembers.Count(x => x.RoomId == m.RoomId),
            })
            .FirstOrDefaultAsync();

    private async Task<string> GenerateUniqueCodeAsync()
    {
        for (var attempt = 0; attempt < 10; attempt++)
        {
            var chars = new char[6];
            for (var i = 0; i < chars.Length; i++)
                chars[i] = CodeAlphabet[RandomNumberGenerator.GetInt32(CodeAlphabet.Length)];

            var code = new string(chars);
            if (!await _db.Rooms.AnyAsync(r => r.JoinCode == code))
                return code;
        }
        throw new InvalidOperationException("Could not generate a unique join code.");
    }
}
