using System.ComponentModel.DataAnnotations;

namespace RAMONET.API.Dtos;

// DTO = Data Transfer Object: the exact shape of JSON that goes in or out of the API.
// We never send the User entity itself, because it holds the password hash.

public class RegisterRequest
{
    [Required, StringLength(60, MinimumLength = 2)]
    public string DisplayName { get; set; } = string.Empty;

    [Required, EmailAddress, StringLength(200)]
    public string Email { get; set; } = string.Empty;

    [Required, StringLength(100, MinimumLength = 6)]
    public string Password { get; set; } = string.Empty;
}

public class LoginRequest
{
    [Required]
    public string Email { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}

public class AuthResponse
{
    public string Token { get; set; } = string.Empty;
    public int UserId { get; set; }
    public string DisplayName { get; set; } = string.Empty;
}
