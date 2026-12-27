param(
  [Parameter(Mandatory)][string]$Plan,
  [Parameter(Mandatory)][string]$Base,
  [Parameter(Mandatory)][string]$Head,
  [string]$OutFile
)
# Generate a review package: commit list, stat summary, and net diff with
# extended context, written to one file the reviewer reads in a single call.
# Prints the package path.
. "$PSScriptRoot/sdd-common.ps1"

$ws = Get-SddWorkspace $Plan
& git rev-parse --verify --quiet "$Base^{commit}" *> $null
if ($LASTEXITCODE -ne 0) { [Console]::Error.WriteLine("bad BASE: $Base"); exit 2 }
& git rev-parse --verify --quiet "$Head^{commit}" *> $null
if ($LASTEXITCODE -ne 0) { [Console]::Error.WriteLine("bad HEAD: $Head"); exit 2 }

if (-not $OutFile) {
  $b7 = (& git rev-parse --short=7 $Base)
  $h7 = (& git rev-parse --short=7 $Head)
  $OutFile = Join-Path $ws "review-$b7..$h7.diff"
}

$content = New-Object System.Collections.Generic.List[string]
$content.Add("# Review package: $Base..$Head")
$content.Add('')
$content.Add('## Commits')
$content.AddRange([string[]]@(& git log --oneline "$Base..$Head"))
$content.Add('')
$content.Add('## Stat')
$content.AddRange([string[]]@(& git diff --stat "$Base..$Head"))
$content.Add('')
$content.Add('## Diff (-U10)')
$content.AddRange([string[]]@(& git diff -U10 "$Base..$Head"))
Set-Content -LiteralPath $OutFile -Value $content -Encoding UTF8
Write-Output ($OutFile.Replace('\', '/'))
