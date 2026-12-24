FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY src/TripatraErp.Api/TripatraErp.Api.csproj src/TripatraErp.Api/
RUN dotnet restore src/TripatraErp.Api/TripatraErp.Api.csproj

COPY src/TripatraErp.Api/ src/TripatraErp.Api/
RUN dotnet publish src/TripatraErp.Api/TripatraErp.Api.csproj \
    -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl fontconfig fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production
ENV TZ=Asia/Jakarta

COPY --from=build /app/publish ./

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD curl -fsS http://localhost:8080/api/health || exit 1

ENTRYPOINT ["dotnet", "TripatraErp.Api.dll"]
