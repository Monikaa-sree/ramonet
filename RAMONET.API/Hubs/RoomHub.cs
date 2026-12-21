using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using RAMONET.API.Data;

namespace RAMONET.API.Hubs;

// The live connection. Browsers connect to /hubs/room with their JWT,
// then call JoinRoom(roomId) to start receiving that room's events.
[Authorize]
public class RoomHub : Hub
{
    private readonly RamonetDbContext _db;

    public RoomHub(RamonetDbContext db)
    {
        _db = db;
    }

    public static string GroupName(int roomId) => $"room-{roomId}";

    public async Task JoinRoom(int roomId)
    {
        var userId = int.Parse(Context.User!.FindFirstValue(ClaimTypes.NameIdentifier)!);

        // Only real members may listen to a room.
        var isMember = await _db.RoomMembers.AnyAsync(m => m.RoomId == roomId && m.UserId == userId);
        if (!isMember)
            throw new HubException("You are not a member of this room.");

        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(roomId));
    }

    public Task LeaveRoom(int roomId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName(roomId));
}
