namespace RAMONET.API.Entities;

// Who is in which room, and their role (Owner or Member). This is the RBAC table.
// Table: RoomMembers. The key is the pair (RoomId, UserId).
public class RoomMember
{
    public int RoomId { get; set; }
    public Room? Room { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }
    public string Role { get; set; } = Roles.Member;
    public DateTime JoinedAtUtc { get; set; } = DateTime.UtcNow;
}

public static class Roles
{
    public const string Owner = "Owner";
    public const string Member = "Member";
}
