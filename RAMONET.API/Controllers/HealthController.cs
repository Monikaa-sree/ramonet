using Microsoft.AspNetCore.Mvc;

namespace RAMONET.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
	[HttpGet]
	public IActionResult Get() =>
		Ok(new { status = "RAMONET API is running", timeUtc = DateTime.UtcNow });
}