using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using TripatraErp.Api.Modules.MasterData.Dtos;
using TripatraErp.Api.Modules.MasterData.Entities;
using TripatraErp.Api.Shared.Data;

namespace TripatraErp.Api.Modules.MasterData.Services;

public sealed class FleetService(AppDbContext db)
{
    public async Task<FleetOverviewResponseDto> GetOverviewAsync(
        string? search,
        CancellationToken ct = default)
    {
        var allVehicles = await db.Vehicles.AsNoTracking().ToListAsync(ct);
        var allDrivers = await db.Drivers.AsNoTracking().ToListAsync(ct);

        var summary = new FleetSummaryDto(
            TotalVehicles: allVehicles.Count,
            ActiveVehicles: allVehicles.Count(v => v.IsActive),
            TotalCapacityLiter: allVehicles.Where(v => v.IsActive).Sum(v => v.CapacityLiter),
            TotalDrivers: allDrivers.Count,
            ActiveDrivers: allDrivers.Count(d => d.IsActive)
        );

        var vehicleQuery = db.Vehicles.AsNoTracking().AsQueryable();
        var driverQuery = db.Drivers.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = $"%{search.Trim()}%";
            vehicleQuery = vehicleQuery.Where(v =>
                EF.Functions.ILike(v.PlateNumber, pattern) ||
                EF.Functions.ILike(v.VehicleType, pattern));

            driverQuery = driverQuery.Where(d =>
                EF.Functions.ILike(d.Name, pattern) ||
                (d.Phone != null && EF.Functions.ILike(d.Phone, pattern)) ||
                (d.LicenseNumber != null && EF.Functions.ILike(d.LicenseNumber, pattern)));
        }

        var vehicles = await vehicleQuery.OrderBy(v => v.PlateNumber).ToListAsync(ct);
        var drivers = await driverQuery.OrderBy(d => d.Name).ToListAsync(ct);

        var vehicleDoCounts = await db.DeliveryOrders.AsNoTracking()
            .Where(d => d.Status != "cancelled")
            .GroupBy(d => d.VehicleId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        var driverDoCounts = await db.DeliveryOrders.AsNoTracking()
            .Where(d => d.Status != "cancelled")
            .GroupBy(d => d.DriverId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);

        var vehicleDtos = vehicles.Select(v => new VehicleItemDto(
            v.Id, v.PlateNumber, v.VehicleType, v.CapacityLiter,
            v.IsActive, vehicleDoCounts.GetValueOrDefault(v.Id, 0), v.UpdatedAt
        )).ToList();

        var driverDtos = drivers.Select(d => new DriverItemDto(
            d.Id, d.Name, d.Phone, d.LicenseNumber,
            d.IsActive, driverDoCounts.GetValueOrDefault(d.Id, 0), d.UpdatedAt
        )).ToList();

        return new FleetOverviewResponseDto(summary, vehicleDtos, driverDtos);
    }

    public async Task<(VehicleItemDto? Item, string? ConflictMessage)> CreateVehicleAsync(
        UpsertVehicleRequest req,
        CancellationToken ct = default)
    {
        var plate = NormalizePlate(req.PlateNumber);
        var exists = await db.Vehicles.IgnoreQueryFilters()
            .AnyAsync(v => v.PlateNumber == plate, ct);

        if (exists)
            return (null, $"Nomor polisi '{plate}' sudah terdaftar.");

        var entity = new Vehicle
        {
            PlateNumber = plate,
            VehicleType = req.VehicleType.Trim().ToUpperInvariant(),
            CapacityLiter = Math.Round(req.CapacityLiter, 2, MidpointRounding.AwayFromZero),
            IsActive = req.IsActive
        };

        db.Vehicles.Add(entity);
        await db.SaveChangesAsync(ct);

        return (new VehicleItemDto(
            entity.Id, entity.PlateNumber, entity.VehicleType,
            entity.CapacityLiter, entity.IsActive, 0, entity.UpdatedAt), null);
    }

    public async Task<(VehicleItemDto? Item, bool NotFound, string? ConflictMessage)> UpdateVehicleAsync(
        long id,
        UpsertVehicleRequest req,
        CancellationToken ct = default)
    {
        var entity = await db.Vehicles.FirstOrDefaultAsync(v => v.Id == id, ct);
        if (entity is null)
            return (null, true, null);

        var plate = NormalizePlate(req.PlateNumber);
        var taken = await db.Vehicles.IgnoreQueryFilters()
            .AnyAsync(v => v.PlateNumber == plate && v.Id != id, ct);

        if (taken)
            return (null, false, $"Nomor polisi '{plate}' sudah digunakan armada lain.");

        entity.PlateNumber = plate;
        entity.VehicleType = req.VehicleType.Trim().ToUpperInvariant();
        entity.CapacityLiter = Math.Round(req.CapacityLiter, 2, MidpointRounding.AwayFromZero);
        entity.IsActive = req.IsActive;

        await db.SaveChangesAsync(ct);

        var doCount = await db.DeliveryOrders.CountAsync(d => d.VehicleId == id && d.Status != "cancelled", ct);
        return (new VehicleItemDto(
            entity.Id, entity.PlateNumber, entity.VehicleType,
            entity.CapacityLiter, entity.IsActive, doCount, entity.UpdatedAt), false, null);
    }

    public async Task<bool> ArchiveVehicleAsync(long id, CancellationToken ct = default)
    {
        var entity = await db.Vehicles.FirstOrDefaultAsync(v => v.Id == id, ct);
        if (entity is null) return false;

        entity.DeletedAt = DateTime.UtcNow;
        entity.IsActive = false;
        await db.SaveChangesAsync(ct);
        return true;
    }

    public async Task<DriverItemDto> CreateDriverAsync(
        UpsertDriverRequest req,
        CancellationToken ct = default)
    {
        var entity = new Driver
        {
            Name = req.Name.Trim().ToUpperInvariant(),
            Phone = CleanOptional(req.Phone),
            LicenseNumber = CleanOptional(req.LicenseNumber)?.ToUpperInvariant(),
            IsActive = req.IsActive
        };

        db.Drivers.Add(entity);
        await db.SaveChangesAsync(ct);

        return new DriverItemDto(entity.Id, entity.Name, entity.Phone, entity.LicenseNumber, entity.IsActive, 0, entity.UpdatedAt);
    }

    public async Task<DriverItemDto?> UpdateDriverAsync(
        long id,
        UpsertDriverRequest req,
        CancellationToken ct = default)
    {
        var entity = await db.Drivers.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (entity is null) return null;

        entity.Name = req.Name.Trim().ToUpperInvariant();
        entity.Phone = CleanOptional(req.Phone);
        entity.LicenseNumber = CleanOptional(req.LicenseNumber)?.ToUpperInvariant();
        entity.IsActive = req.IsActive;

        await db.SaveChangesAsync(ct);

        var doCount = await db.DeliveryOrders.CountAsync(d => d.DriverId == id && d.Status != "cancelled", ct);
        return new DriverItemDto(entity.Id, entity.Name, entity.Phone, entity.LicenseNumber, entity.IsActive, doCount, entity.UpdatedAt);
    }

    public async Task<bool> ArchiveDriverAsync(long id, CancellationToken ct = default)
    {
        var entity = await db.Drivers.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (entity is null) return false;

        entity.DeletedAt = DateTime.UtcNow;
        entity.IsActive = false;
        await db.SaveChangesAsync(ct);
        return true;
    }

    private static string NormalizePlate(string raw)
        => Regex.Replace(raw.Trim().ToUpperInvariant(), @"\s+", " ");

    private static string? CleanOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
