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
[Route("api/rooms/{roomId:int}/tasks")]
public class TasksController : ControllerBase
{
    private readonly RamonetDbContext _db;
    private readonly EventService _events;

    public TasksController(RamonetDbContext db, EventService events)
    {
        _db = db;
        _events = events;
    }

    private int CurrentUserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    // GET /api/rooms/5/tasks
    [HttpGet]
    public async Task<ActionResult<List<TaskDto>>> List(int roomId)
    {
        if (!await _events.IsMemberAsync(roomId, CurrentUserId))
            return NotFound();

        var tasks = await _db.TaskItems
            .Where(t => t.RoomId == roomId)
            .OrderBy(t => t.IsDone)
            .ThenBy(t => t.Id)
            .Select(t => new TaskDto
            {
                Id = t.Id,
                Title = t.Title,
                IsDone = t.IsDone,
                CreatedByName = t.CreatedBy!.DisplayName,
            })
            .ToListAsync();

        return Ok(tasks);
    }

    // POST /api/rooms/5/tasks   { "title": "..." }
    [HttpPost]
    public async Task<ActionResult<TaskDto>> Create(int roomId, CreateTaskRequest request)
    {
        var userId = CurrentUserId;
        if (!await _events.IsMemberAsync(roomId, userId))
            return NotFound();

        var task = new TaskItem
        {
            RoomId = roomId,
            Title = request.Title.Trim(),
            CreatedById = userId,
        };
        _db.TaskItems.Add(task);
        await _db.SaveChangesAsync();

        // Saved as an event too: it appears in the activity feed and feeds Smart Join.
        await _events.AddAsync(roomId, userId, EventTypes.TaskAdded, task.Title);

        return Ok(await ToDto(task.Id));
    }

    // PATCH /api/rooms/5/tasks/3   { "isDone": true }
    [HttpPatch("{taskId:int}")]
    public async Task<ActionResult<TaskDto>> Update(int roomId, int taskId, UpdateTaskRequest request)
    {
        var userId = CurrentUserId;
        if (!await _events.IsMemberAsync(roomId, userId))
            return NotFound();

        var task = await _db.TaskItems.FirstOrDefaultAsync(t => t.Id == taskId && t.RoomId == roomId);
        if (task is null)
            return NotFound();

        if (task.IsDone != request.IsDone)
        {
            task.IsDone = request.IsDone;
            task.CompletedAtUtc = request.IsDone ? DateTime.UtcNow : null;
            await _db.SaveChangesAsync();

            await _events.AddAsync(
                roomId, userId,
                request.IsDone ? EventTypes.TaskCompleted : EventTypes.TaskReopened,
                task.Title);
        }

        return Ok(await ToDto(task.Id));
    }

    private Task<TaskDto> ToDto(int taskId) =>
        _db.TaskItems
            .Where(t => t.Id == taskId)
            .Select(t => new TaskDto
            {
                Id = t.Id,
                Title = t.Title,
                IsDone = t.IsDone,
                CreatedByName = t.CreatedBy!.DisplayName,
            })
            .FirstAsync();
}
