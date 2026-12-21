using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RAMONET.API.Dtos;
using RAMONET.API.Services;

namespace RAMONET.API.Controllers;

[ApiController]
[Authorize]
[Route("api/rooms/{roomId:int}/smart-join")]
public class SmartJoinController : ControllerBase
{
    private readonly SmartJoinService _smartJoin;
    private readonly EventService _events;

    public SmartJoinController(SmartJoinService smartJoin, EventService events)
    {
        _smartJoin = smartJoin;
        _events = events;
    }

    // GET /api/rooms/5/smart-join  -> the briefing, only for members of the room
    [HttpGet]
    public async Task<ActionResult<SmartJoinDto>> Get(int roomId)
    {
        var userId = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        if (!await _events.IsMemberAsync(roomId, userId))
            return NotFound();

        return Ok(await _smartJoin.BuildAsync(roomId));
    }
}
