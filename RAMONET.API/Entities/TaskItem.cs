namespace RAMONET.API.Entities;

// A to-do for the room. Table: TaskItems
public class TaskItem
{
    public int Id { get; set; }
    public int RoomId { get; set; }
    public Room? Room { get; set; }
    public string Title { get; set; } = string.Empty;
    public bool IsDone { get; set; }
    public int CreatedById { get; set; }
    public User? CreatedBy { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAtUtc { get; set; }
}
