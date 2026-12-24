using Microsoft.AspNetCore.Mvc;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Services;
using TripatraErp.Api.Shared.Security;
using TripatraErp.Api.Shared.Services;

namespace TripatraErp.Api.Modules.MasterData.Controllers;

[ApiController]
[Route("api/master/fleet")]
public sealed class FleetController(
    FleetService fleetService,
    AuditLogService auditLog) : ControllerBase
{
    [HttpGet]
    [RequirePermission(PermissionCatalog.MasterFleetView)]
    public async Task<ActionResult<FleetOverviewResponseDto>> GetOverview(
        [FromQuery] string? q,
        CancellationToken ct = default)
        => Ok(await fleetService.GetOverviewAsync(q, ct));

    [HttpPost("vehicles")]
    [RequirePermission(PermissionCatalog.MasterFleetManage)]
    public async Task<ActionResult<VehicleItemDto>> CreateVehicle(
        [FromBody] UpsertVehicleRequest req,
        CancellationToken ct)
    {
        var (item, conflict) = await fleetService.CreateVehicleAsync(req, ct);
        if (conflict is not null) return Conflict(new { message = conflict });

        await auditLog.RecordAsync("MasterData", "VEHICLE_CREATED", "Vehicle",
            entityId: item!.Id.ToString(), newValues: item, ct: ct);

        return Created($"/api/master/fleet/vehicles/{item.Id}", item);
    }

    [HttpPut("vehicles/{id:long}")]
    [RequirePermission(PermissionCatalog.MasterFleetManage)]
    public async Task<ActionResult<VehicleItemDto>> UpdateVehicle(
        long id,
        [FromBody] UpsertVehicleRequest req,
        CancellationToken ct)
    {
        var (item, notFound, conflict) = await fleetService.UpdateVehicleAsync(id, req, ct);
        if (notFound) return NotFound(new { message = "Armada tidak ditemukan." });
        if (conflict is not null) return Conflict(new { message = conflict });

        await auditLog.RecordAsync("MasterData", "VEHICLE_UPDATED", "Vehicle",
            entityId: id.ToString(), newValues: item, ct: ct);

        return Ok(item);
    }

    [HttpDelete("vehicles/{id:long}")]
    [RequirePermission(PermissionCatalog.MasterFleetManage)]
    public async Task<IActionResult> ArchiveVehicle(long id, CancellationToken ct)
    {
        var archived = await fleetService.ArchiveVehicleAsync(id, ct);
        if (!archived) return NotFound(new { message = "Armada tidak ditemukan." });

        await auditLog.RecordAsync("MasterData", "VEHICLE_ARCHIVED", "Vehicle",
            entityId: id.ToString(), ct: ct);

        return NoContent();
    }

    [HttpPost("drivers")]
    [RequirePermission(PermissionCatalog.MasterFleetManage)]
    public async Task<ActionResult<DriverItemDto>> CreateDriver(
        [FromBody] UpsertDriverRequest req,
        CancellationToken ct)
    {
        var item = await fleetService.CreateDriverAsync(req, ct);

        await auditLog.RecordAsync("MasterData", "DRIVER_CREATED", "Driver",
            entityId: item.Id.ToString(), newValues: item, ct: ct);

        return Created($"/api/master/fleet/drivers/{item.Id}", item);
    }

    [HttpPut("drivers/{id:long}")]
    [RequirePermission(PermissionCatalog.MasterFleetManage)]
    public async Task<ActionResult<DriverItemDto>> UpdateDriver(
        long id,
        [FromBody] UpsertDriverRequest req,
        CancellationToken ct)
    {
        var item = await fleetService.UpdateDriverAsync(id, req, ct);
        if (item is null) return NotFound(new { message = "Pengemudi tidak ditemukan." });

        await auditLog.RecordAsync("MasterData", "DRIVER_UPDATED", "Driver",
            entityId: id.ToString(), newValues: item, ct: ct);

        return Ok(item);
    }

    [HttpDelete("drivers/{id:long}")]
    [RequirePermission(PermissionCatalog.MasterFleetManage)]
    public async Task<IActionResult> ArchiveDriver(long id, CancellationToken ct)
    {
        var archived = await fleetService.ArchiveDriverAsync(id, ct);
        if (!archived) return NotFound(new { message = "Pengemudi tidak ditemukan." });

        await auditLog.RecordAsync("MasterData", "DRIVER_ARCHIVED", "Driver",
            entityId: id.ToString(), ct: ct);

        return NoContent();
    }
}
