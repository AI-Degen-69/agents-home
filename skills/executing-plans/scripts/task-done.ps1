param(
  [Parameter(Mandatory)][string]$Plan,
  [Parameter(Mandatory)][string]$N,
  [Parameter(Mandatory)][string]$Base,
  [Parameter(Mandatory)][string]$Test
)
# Close one task of an inline plan execution in a single call.
# Runs the test command, keeps full output in the workspace, prints the tail,
# and only on exit 0 appends the completion line to the ledger.
# Exit code: the test command's exit status.
. "$PSScriptRoot/sdd-common.ps1"

$ws = Get-SddWorkspace $Plan
& git rev-parse --verify --quiet "$Base^{commit}" *> $null
if ($LASTEXITCODE -ne 0) {
  [Console]::Error.WriteLine("bad BASE: $Base")
  exit 2
}
$log = Join-Path $ws "task-$N-tests.log"
$ledger = Join-Path $ws 'progress.md'

$output = & pwsh -NoProfile -Command $Test 2>&1 | ForEach-Object { "$_" }
$rc = $LASTEXITCODE
Set-Content -LiteralPath $log -Value $output -Encoding UTF8
($output | Select-Object -Last 5) | Write-Output

if ($rc -ne 0) {
  [Console]::Error.WriteLine("task-done: test command exited $rc; Task $N NOT recorded (full output: $log)")
  exit $rc
}

$last = ($output | Where-Object { $_ -match '\S' } | Select-Object -Last 1)
if ($null -eq $last) { $last = '' }
$last = $last.TrimEnd("`r")
if ($last) {
  $result = "exit 0 — $last (log: task-$N-tests.log)"
} else {
  $result = "exit 0 (no output), log: task-$N-tests.log"
}
if (-not (Test-Path -LiteralPath $ledger)) {
  Set-Content -LiteralPath $ledger -Value "# SDD ledger — plan: $Plan" -Encoding UTF8
}
$shortBase = (& git rev-parse --short=7 $Base)
$shortHead = (& git rev-parse --short=7 HEAD)
$line = "Task ${N}: complete (commits ${shortBase}..${shortHead}, tests: $Test → $result)"
Add-Content -LiteralPath $ledger -Value $line -Encoding UTF8
Write-Output "ledger: $line"
