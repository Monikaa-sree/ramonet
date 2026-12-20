namespace RAMONET.API.Entities;

// One row per registered person. Table: Users
public class User
{
    public int Id { get; set; }
    public string DisplayName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;      // must be unique
    public string PasswordHash { get; set; } = string.Empty; // never the real password
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
