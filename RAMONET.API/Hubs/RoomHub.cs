using System.Collections.Concurrent;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using RAMONET.API.Data;
using RAMONET.API.Entities;
using RAMONET.API.Services;

namespace RAMONET.API.Hubs;

// Who is sharing their screen in a room (sent to browsers as JSON).
public record ScreenSharePresenter(int RoomId, int UserId, string Name, string ConnectionId);
public record ScreenShareState(int RoomId, ScreenSharePresenter? Presenter);

// The live connection. Browsers connect to /hubs/room with their JWT,
// then call JoinRoom(roomId) to start receiving that room's events.
//
// Screen sharing: the VIDEO goes straight from browser to browser (WebRTC).
// This hub only carries the small "setup" messages (offer, answer, ice) between two people.
[Authorize]
public class RoomHub : Hub
{
    // One presenter per room. Key = roomId. Removed when the presenter stops or disconnects.
    private static readonly ConcurrentDictionary<int, ScreenSharePresenter> Presenters = new();

    private readonly RamonetDbContext _db;
    private readonly EventService _events;

    public RoomHub(RamonetDbContext db, EventService events)
    {
        _db = db;
        _events = events;
    }

    public static string GroupName(int roomId) => $"room-{roomId}";

    private int CurrentUserId => int.Parse(Context.User!.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // Only real members may use a room.
    private async Task RequireMemberAsync(int roomId)
    {
        var userId = CurrentUserId;
        var isMember = await _db.RoomMembers.AnyAsync(m => m.RoomId == roomId && m.UserId == userId);
        if (!isMember)
            throw new HubException("You are not a member of this room.");
    }

    public async Task JoinRoom(int roomId)
    {
        await RequireMemberAsync(roomId);
        await Groups.AddToGroupAsync(Context.ConnectionId, GroupName(roomId));

        // A late joiner learns at once if someone is sharing their screen.
        if (Presenters.TryGetValue(roomId, out var presenter))
            await Clients.Caller.SendAsync("ScreenShareChanged", new ScreenShareState(roomId, presenter));
    }

    public Task LeaveRoom(int roomId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName(roomId));

    // ---- Screen sharing -------------------------------------------------

    public async Task StartScreenShare(int roomId)
    {
        await RequireMemberAsync(roomId);

        var name = Context.User!.FindFirstValue(ClaimTypes.Name) ?? "Someone";
        var presenter = new ScreenSharePresenter(roomId, CurrentUserId, name, Context.ConnectionId);

        if (!Presenters.TryAdd(roomId, presenter))
            throw new HubException("Someone is already sharing their screen.");

        await Clients.Group(GroupName(roomId)).SendAsync("ScreenShareChanged", new ScreenShareState(roomId, presenter));
        await _events.AddAsync(roomId, presenter.UserId, EventTypes.ScreenShareStarted, $"{name} started sharing their screen");
    }

    public async Task StopScreenShare(int roomId)
    {
        if (Presenters.TryGetValue(roomId, out var presenter) && presenter.ConnectionId == Context.ConnectionId)
            await EndShareAsync(presenter);
    }

    // A viewer asks the presenter to start sending the video to them.
    public async Task RequestScreen(int roomId)
    {
        await RequireMemberAsync(roomId);
        if (Presenters.TryGetValue(roomId, out var presenter))
            await Clients.Client(presenter.ConnectionId).SendAsync("ViewerRequested", Context.ConnectionId);
    }

    // Passes a WebRTC setup message (offer / answer / ice) to ONE other person.
    // Allowed only between the room's presenter and a viewer.
    public async Task SendSignal(int roomId, string targetConnectionId, string kind, string payload)
    {
        await RequireMemberAsync(roomId);

        if (kind is not ("offer" or "answer" or "ice") || string.IsNullOrEmpty(payload) || payload.Length > 20_000)
            throw new HubException("Invalid signal.");

        if (!Presenters.TryGetValue(roomId, out var presenter))
            throw new HubException("Nobody is sharing a screen.");

        if (presenter.ConnectionId != Context.ConnectionId && presenter.ConnectionId != targetConnectionId)
            throw new HubException("Invalid signal target.");

        await Clients.Client(targetConnectionId)
            .SendAsync("Signal", new { fromConnectionId = Context.ConnectionId, kind, payload });
    }

    // Closing the tab or losing the connection ends the share, so nobody sees a frozen screen.
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        foreach (var presenter in Presenters.Values.Where(p => p.ConnectionId == Context.ConnectionId).ToList())
        {
            try { await EndShareAsync(presenter); } catch { /* the connection is gone anyway */ }
        }
        await base.OnDisconnectedAsync(exception);
    }

    private async Task EndShareAsync(ScreenSharePresenter presenter)
    {
        // Remove only if it is still THIS presenter (avoids ending someone else's newer share).
        if (!Presenters.TryRemove(new KeyValuePair<int, ScreenSharePresenter>(presenter.RoomId, presenter)))
            return;

        await Clients.Group(GroupName(presenter.RoomId)).SendAsync("ScreenShareChanged", new ScreenShareState(presenter.RoomId, null));
        await _events.AddAsync(presenter.RoomId, presenter.UserId, EventTypes.ScreenShareStopped, $"{presenter.Name} stopped sharing their screen");
    }
}
