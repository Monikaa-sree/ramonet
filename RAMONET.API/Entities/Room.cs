namespace RAMONET.API.Entities;

// A shared research room. People join it with the 6-letter JoinCode. Table: Rooms
public class Room
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string JoinCode { get; set; } = string.Empty;   // must be unique
    public int OwnerId { get; set; }
    public User? Owner { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
