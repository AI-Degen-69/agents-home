#Requires -Version 5.1
<#
.SYNOPSIS
  Read-only inventory of Gemini, OpenCode, and Hermes plugins and sync state.

.DESCRIPTION
  Reports installed plugins without changing files:
    Gemini   -> %USERPROFILE%\.gemini\config\plugins + config.json + remote_plugin_sync_state.json
    OpenCode -> %USERPROFILE%\.config\opencode\plugins
    Hermes   -> %LOCALAPPDATA%\hermes\plugins + .install-metadata.json + plugin-data

.EXAMPLE
  .\audit-harness-plugins.ps1
#>
[CmdletBinding()]
param()

$rows = New-Object System.Collections.Generic.List[object]
function Add-Row([string]$Harness, [string]$Name, [string]$Kind, [string]$State) {
    $rows.Add([PSCustomObject]@{ Harness = $Harness; Plugin = $Name; Kind = $Kind; State = $State })
}

function Read-Json([string]$Path) {
    if (-not (Test-Path $Path)) { return $null }
    return Get-Content $Path -Raw -Encoding UTF8 | ConvertFrom-Json
}

# Gemini / Antigravity
$geminiRoot = Join-Path $env:USERPROFILE '.gemini\config'
$geminiPlugins = Join-Path $geminiRoot 'plugins'
$geminiCfg = Read-Json (Join-Path $geminiRoot 'config.json')
$geminiSync = Read-Json (Join-Path $geminiRoot 'remote_plugin_sync_state.json')

$geminiNames = @()
if ($geminiCfg -and $geminiCfg.plugins) {
    $geminiNames += $geminiCfg.plugins.PSObject.Properties.Name
}
if (Test-Path $geminiPlugins) {
    $geminiNames += Get-ChildItem $geminiPlugins -Directory -Force | ForEach-Object Name
}
foreach ($name in ($geminiNames | Sort-Object -Unique)) {
    $cfg = $null
    if ($geminiCfg -and $geminiCfg.plugins) { $cfg = $geminiCfg.plugins.$name }
    $state = @()
    if ($cfg) {
        if ($null -ne $cfg.enabled) { $state += "enabled=$($cfg.enabled)" }
        if ($cfg.installedFrom -and $cfg.installedFrom.version) {
            $state += "version=$($cfg.installedFrom.version)"
            $state += "marketplace=$($cfg.installedFrom.marketplace)"
        }
    }
    if (Test-Path (Join-Path $geminiPlugins $name)) { $kind = 'plugin dir' } else { $kind = 'config only' }
    if ($state.Count -eq 0) { $state += 'listed' }
    Add-Row 'Gemini' $name $kind ($state -join ' ')
}

# OpenCode
$opencodeRoot = Join-Path $env:USERPROFILE '.config\opencode'
$opencodePlugins = Join-Path $opencodeRoot 'plugins'
$opencodeCfg = Read-Json (Join-Path $opencodeRoot 'opencode.json')
$opencodeConfigured = @()
if ($opencodeCfg -and $opencodeCfg.plugin) {
    $opencodeConfigured = @($opencodeCfg.plugin)
}
if (Test-Path $opencodePlugins) {
    foreach ($item in (Get-ChildItem $opencodePlugins -Force | Sort-Object Name)) {
        if ($item.PSIsContainer) {
            $version = ''
            $pkgPath = Join-Path $item.FullName 'package.json'
            if (Test-Path $pkgPath) {
                $pkg = Read-Json $pkgPath
                if ($pkg -and $pkg.version) { $version = " version=$($pkg.version)" }
            }
            Add-Row 'OpenCode' $item.Name 'plugin dir' "installed$version"
        } else {
            Add-Row 'OpenCode' $item.Name 'plugin file' 'installed'
        }
    }
}
foreach ($entry in $opencodeConfigured) {
    $label = if ($entry -is [string]) { $entry } else { $entry.PSObject.Properties.Name -join '' }
    $onDisk = @($rows | Where-Object { $_.Harness -eq 'OpenCode' -and $_.Plugin -eq $label })
    if ($onDisk.Count -eq 0) {
        Add-Row 'OpenCode' ([string]$entry) 'config' 'listed in opencode.json, no local file'
    }
}

# Hermes
$hermesRoot = Join-Path $env:LOCALAPPDATA 'hermes\plugins'
$hermesMeta = Read-Json (Join-Path $hermesRoot '.install-metadata.json')
$hermesNames = @()
if (Test-Path $hermesRoot) {
    $hermesNames += Get-ChildItem $hermesRoot -Directory -Force | ForEach-Object Name
}
if ($hermesMeta) {
    $hermesNames += $hermesMeta.PSObject.Properties.Name
}
foreach ($name in ($hermesNames | Sort-Object -Unique)) {
    $dir = Join-Path $hermesRoot $name
    $meta = $null
    if ($hermesMeta) { $meta = $hermesMeta.$name }
    $state = @()
    if (Test-Path $dir) {
        if (Test-Path (Join-Path $dir '__init__.py')) { $state += 'package' }
        if (Test-Path (Join-Path $dir 'plugin.json')) { $state += 'manifest' }
        $kind = 'plugin dir'
    } else {
        $state += 'metadata only'
        $kind = 'install metadata'
    }
    if ($meta) {
        if ($null -ne $meta.pinned) { $state += "pinned=$($meta.pinned)" }
        if ($meta.revision) { $state += "rev=$($meta.revision.Substring(0, [Math]::Min(8, $meta.revision.Length)))" }
        if ($meta.source) { $state += "source=$($meta.source)" }
    }
    Add-Row 'Hermes' $name $kind ($state -join ' ')
}
$hermesData = Join-Path $env:LOCALAPPDATA 'hermes\plugin-data'
if (Test-Path $hermesData) {
    foreach ($dir in (Get-ChildItem $hermesData -Directory -Force | Sort-Object Name)) {
        Add-Row 'Hermes' $dir.Name 'plugin-data' 'runtime data'
    }
}

if ($rows.Count -eq 0) {
    Write-Host 'No harness plugin directories found.'
    exit 0
}

Write-Host "Harness plugin inventory ($env:USERNAME)"
$rows | Format-Table -AutoSize | Out-String | Write-Host

if ($geminiSync) {
    $synced = @()
    $deleted = @()
    if ($geminiSync.plugins) {
        foreach ($p in $geminiSync.plugins.PSObject.Properties) {
            if ($p.Value.deleted) { $deleted += $p.Name }
            else {
                $version = if ($p.Value.version) { "@$($p.Value.version)" } else { '' }
                $synced += "$($p.Name)$version"
            }
        }
    }
    $unmatched = @()
    if ($geminiSync.unmatched) { $unmatched = @($geminiSync.unmatched.PSObject.Properties.Name) }
    Write-Host 'Gemini sync state:'
    Write-Host "  time=$($geminiSync.syncTime) synced=$($synced -join ', ') deleted=$($deleted -join ', ') unmatched=$($unmatched -join ', ')"
}
