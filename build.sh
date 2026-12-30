#!/usr/bin/env bash
# Builds the installer into dist/. Works on Linux and on GitHub Actions. Needs the .NET 10 SDK and NSIS.
set -euo pipefail
cd "$(dirname "$0")"
version=$(sed -n 's:.*<Version>\(.*\)</Version>.*:\1:p' src/App/App.csproj)
name="flop-and-loot_v$version"
rm -rf build dist && mkdir -p dist
dotnet run --project src/Tests
dotnet publish src/App -c Release -r win-x64 --self-contained -p:PublishSingleFile=true \
  -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o "build/$name"
cp README.md CHANGELOG.md LICENSE THIRD-PARTY-NOTICES.md "build/$name/"
makensis -V2 -DVERSION="$version" -DSOURCE="../build/$name" -DOUTPUT="../dist/${name}_setup.exe" installer/installer.nsi
(cd dist && sha256sum * > SHA256SUMS.txt && cat SHA256SUMS.txt)
