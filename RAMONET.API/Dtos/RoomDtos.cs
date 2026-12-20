using System.ComponentModel.DataAnnotations;

namespace RAMONET.API.Dtos;

public class CreateRoomRequest
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string Name { get; set; } = string.Empty;
}

public class JoinRoomRequest
{
    [Required, StringLength(6, MinimumLength = 6)]
    public string JoinCode { get; set; } = string.Empty;
}

// What the browser sees about a room. Role is the CURRENT user's role in that room.
public class RoomDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string JoinCode { get; set; } = string.Empty;
    public int MemberCount { get; set; }
    public string Role { get; set; } = string.Empty;
}
