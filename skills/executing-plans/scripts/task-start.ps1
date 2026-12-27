param(
  [Parameter(Mandatory)][string]$Plan,
  [Parameter(Mandatory)][string]$N
)
# Begin one task of an inline plan execution in a single call.
# Prints: brief path and BASE (full SHA of HEAD).
. "$PSScriptRoot/sdd-common.ps1"

$ws = Get-SddWorkspace $Plan
$brief = Join-Path $ws "task-$N-brief.md"
$text = Get-TaskBriefText $Plan $N
Set-Content -LiteralPath $brief -Value $text -Encoding UTF8
$base = & git rev-parse --verify HEAD
if ($LASTEXITCODE -ne 0) {
  [Console]::Error.WriteLine('sdd: repository has no commit yet')
  exit 2
}
Write-Output "brief: $($brief.Replace('\', '/'))"
Write-Output "base: $base"
