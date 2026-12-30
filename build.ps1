# Builds the installer and the portable zip into dist\ on Windows. Needs the .NET 10 SDK and NSIS (https://nsis.sourceforge.io).
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Run { & $args[0] $args[1..($args.Count - 1)]; if ($LASTEXITCODE -ne 0) { throw "$($args[0]) failed." } }

$version = ([xml](Get-Content src\App\App.csproj)).Project.PropertyGroup.Version | Where-Object { $_ } | Select-Object -First 1
$name = "flop-and-loot_v$version"
$makensis = (Get-Command makensis -ErrorAction SilentlyContinue).Source
if (-not $makensis) { $makensis = "${env:ProgramFiles(x86)}\NSIS\makensis.exe" }
if (-not (Test-Path $makensis)) { throw 'NSIS was not found.' }

foreach ($folder in 'build', 'dist') { if (Test-Path $folder) { Remove-Item $folder -Recurse } }
New-Item -ItemType Directory dist | Out-Null
Run dotnet run --project src\Tests
Run dotnet publish src\App -c Release -r win-x64 --self-contained '-p:PublishSingleFile=true' '-p:IncludeNativeLibrariesForSelfExtract=true' '-p:EnableCompressionInSingleFile=true' -o "build\$name"
Copy-Item README.md, CHANGELOG.md, LICENSE, THIRD-PARTY-NOTICES.md "build\$name"
Compress-Archive "build\$name" "dist\${name}_portable.zip"
Run $makensis /V2 "/DVERSION=$version" "/DSOURCE=$PSScriptRoot\build\$name" "/DOUTPUT=$PSScriptRoot\dist\${name}_setup.exe" installer\installer.nsi
$sums = Get-ChildItem dist -File | ForEach-Object { "$((Get-FileHash $_.FullName).Hash.ToLower())  $($_.Name)" }
[IO.File]::WriteAllText("$PSScriptRoot\dist\SHA256SUMS.txt", ($sums -join "`n") + "`n")
Get-Content dist\SHA256SUMS.txt
