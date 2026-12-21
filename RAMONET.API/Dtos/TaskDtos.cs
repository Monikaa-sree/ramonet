using System.ComponentModel.DataAnnotations;

namespace RAMONET.API.Dtos;

public class CreateTaskRequest
{
    [Required, StringLength(200, MinimumLength = 1)]
    public string Title { get; set; } = string.Empty;
}

public class UpdateTaskRequest
{
    public bool IsDone { get; set; }
}

public class TaskDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public bool IsDone { get; set; }
    public string CreatedByName { get; set; } = string.Empty;
}
