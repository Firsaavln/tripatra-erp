using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/fleet")]
[Authorize]
public sealed class FleetController(FleetService fleetService) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<FleetOverviewResponseDto>> GetOverview(
        [FromQuery] string? q,
        CancellationToken ct = default)
    {
        var result = await fleetService.GetOverviewAsync(q, ct);
        return Ok(result);
    }

    [HttpPost("vehicles")]
    [Authorize(Roles = "superadmin,admin,operasional")]
    public async Task<ActionResult<VehicleItemDto>> CreateVehicle(
        [FromBody] UpsertVehicleRequest req,
        CancellationToken ct)
    {
        var (item, conflict) = await fleetService.CreateVehicleAsync(req, ct);
        if (conflict is not null)
            return Conflict(new { message = conflict });

        return Created($"/api/master/fleet/vehicles/{item!.Id}", item);
    }

    [HttpPut("vehicles/{id:long}")]
    [Authorize(Roles = "superadmin,admin,operasional")]
    public async Task<ActionResult<VehicleItemDto>> UpdateVehicle(
        long id,
        [FromBody] UpsertVehicleRequest req,
        CancellationToken ct)
    {
        var (item, notFound, conflict) = await fleetService.UpdateVehicleAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Armada tidak ditemukan." });
        if (conflict is not null) return Conflict(new { message = conflict });

        return Ok(item);
    }

    [HttpDelete("vehicles/{id:long}")]
    [Authorize(Roles = "superadmin,admin")]
    public async Task<IActionResult> ArchiveVehicle(long id, CancellationToken ct)
    {
        var archived = await fleetService.ArchiveVehicleAsync(id, ct);
        return archived ? NoContent() : NotFound(new { message = "Armada tidak ditemukan." });
    }

    [HttpPost("drivers")]
    [Authorize(Roles = "superadmin,admin,operasional")]
    public async Task<ActionResult<DriverItemDto>> CreateDriver(
        [FromBody] UpsertDriverRequest req,
        CancellationToken ct)
    {
        var item = await fleetService.CreateDriverAsync(req, ct);
        return Created($"/api/master/fleet/drivers/{item.Id}", item);
    }

    [HttpPut("drivers/{id:long}")]
    [Authorize(Roles = "superadmin,admin,operasional")]
    public async Task<ActionResult<DriverItemDto>> UpdateDriver(
        long id,
        [FromBody] UpsertDriverRequest req,
        CancellationToken ct)
    {
        var item = await fleetService.UpdateDriverAsync(id, req, ct);
        return item is null
            ? NotFound(new { message = "Pengemudi tidak ditemukan." })
            : Ok(item);
    }

    [HttpDelete("drivers/{id:long}")]
    [Authorize(Roles = "superadmin,admin")]
    public async Task<IActionResult> ArchiveDriver(long id, CancellationToken ct)
    {
        var archived = await fleetService.ArchiveDriverAsync(id, ct);
        return archived ? NoContent() : NotFound(new { message = "Pengemudi tidak ditemukan." });
    }
}
