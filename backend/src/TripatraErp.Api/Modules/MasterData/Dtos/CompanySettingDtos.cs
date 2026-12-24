using System.ComponentModel.DataAnnotations;

namespace TripatraErp.Api.Modules.MasterData.Dtos;

public sealed record CompanySettingDto(
    long Id,
    string CompanyName,
    string? Tagline,
    string Address,
    string City,
    string Npwp,
    string PhonePrimary,
    string? PhoneSecondary,
    string? ComplaintPhone,
    string DirectorName,
    string DirectorTitle,
    decimal DefaultPpnRate,
    DateTime UpdatedAt
);

public sealed record UpdateCompanySettingRequest(
    [Required, MaxLength(150)] string CompanyName,
    [MaxLength(150)] string? Tagline,
    [Required, MaxLength(500)] string Address,
    [Required, MaxLength(80)] string City,
    [Required, MaxLength(40)] string Npwp,
    [Required, MaxLength(40)] string PhonePrimary,
    [MaxLength(40)] string? PhoneSecondary,
    [MaxLength(40)] string? ComplaintPhone,
    [Required, MaxLength(120)] string DirectorName,
    [Required, MaxLength(60)] string DirectorTitle,
    [Range(0, 100)] decimal DefaultPpnRate
);
