# Shared helpers for executing-plans scripts (PowerShell port of upstream Superpowers).
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Get-SddRepo {
  $root = & git rev-parse --show-toplevel 2>$null
  if ($LASTEXITCODE -ne 0 -or -not $root) {
    [Console]::Error.WriteLine('sdd: not inside a git working tree')
    exit 2
  }
  return ([string]($root | Select-Object -First 1)).Replace('\', '/')
}

# shortcut: one workspace per plan basename, no collision marker; add plan-path marker if two plans share a filename in one repo.
function Get-SddWorkspace([string]$Plan) {
  $repo = Get-SddRepo
  $planName = [IO.Path]::GetFileNameWithoutExtension($Plan)
  if (-not $planName) {
    [Console]::Error.WriteLine("cannot derive a workspace name from: $Plan")
    exit 2
  }
  $base = Join-Path $repo '.superpowers/sdd'
  New-Item -ItemType Directory -Force -Path $base | Out-Null
  $gitignore = Join-Path $base '.gitignore'
  if (-not (Test-Path -LiteralPath $gitignore)) {
    Set-Content -LiteralPath $gitignore -Value '*' -NoNewline
  }
  $dir = Join-Path $base $planName
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  return (Resolve-Path -LiteralPath $dir).Path.Replace('\', '/')
}

function Get-TaskBriefText([string]$Plan, [string]$N) {
  if (-not (Test-Path -LiteralPath $Plan)) {
    [Console]::Error.WriteLine("no such plan file: $Plan")
    exit 2
  }
  $lines = @(Get-Content -LiteralPath $Plan -Encoding UTF8)
  $taskRe = '^(#+)[ \t]+Task[ \t]+([A-Za-z0-9]+(?:\.[A-Za-z0-9]+)*)(?=[^A-Za-z0-9.]|$)'
  $headingRe = '^(#+) '

  # Pass 1: find task bounds outside code fences.
  $inFence = $false
  $fenceChar = ''
  $fenceLen = 0
  $start = -1
  $level = 0
  $firstTaskIdx = -1
  for ($i = 0; $i -lt $lines.Count; $i++) {
    $line = $lines[$i]
    if ($inFence) {
      if ($line -match "^ {0,3}$([regex]::Escape($fenceChar)){$fenceLen,}[ \t]*$") { $inFence = $false }
      continue
    }
    if ($line -match '^ {0,3}(```+|~~~+)'){
      $inFence = $true
      $fenceChar = if ($Matches[1][0] -eq '`') { '`' } else { '~' }
      $fenceLen = $Matches[1].Length
      continue
    }
    if ($line -match $taskRe) {
      $id = $Matches[2]
      $hlevel = $Matches[1].Length
      if ($id -notmatch '[0-9]') { continue }
      if ($firstTaskIdx -lt 0) { $firstTaskIdx = $i }
      if ($start -lt 0) {
        if ($id -eq $N) {
          $start = $i
          $level = $hlevel
        }
      } elseif ($hlevel -le $level) {
        break
      }
    } elseif ($start -ge 0 -and $line -match $headingRe -and $Matches[1].Length -le $level) {
      break
    }
  }
  if ($start -lt 0) {
    [Console]::Error.WriteLine("task ${N} not found in ${Plan} (no heading matching 'Task ${N}')")
    exit 3
  }

  # End bound: first heading at same or shallower depth after the task heading.
  $end = $lines.Count - 1
  $inFence = $false
  for ($i = $start + 1; $i -lt $lines.Count; $i++) {
    $line = $lines[$i]
    if ($inFence) {
      if ($line -match "^ {0,3}$([regex]::Escape($fenceChar)){$fenceLen,}[ \t]*$") { $inFence = $false }
      continue
    }
    if ($line -match '^ {0,3}(```+|~~~+)'){
      $inFence = $true
      $fenceChar = if ($Matches[1][0] -eq '`') { '`' } else { '~' }
      $fenceLen = $Matches[1].Length
      continue
    }
    if ($line -match $headingRe -and $Matches[1].Length -le $level) { $end = $i - 1; break }
  }

  # Preamble: everything before the first Task heading, minus authoring notes.
  $pre = @()
  if ($firstTaskIdx -gt 0) { $pre = @($lines[0..($firstTaskIdx - 1)]) }
  $filtered = New-Object System.Collections.Generic.List[string]
  $skippingQuote = $false
  foreach ($l in $pre) {
    if ($l -match '^>[ \t]*\*\*For agentic workers:\*\*') { $skippingQuote = $true; continue }
    if ($skippingQuote) {
      if ($l -match '^>') { continue }
      $skippingQuote = $false
    }
    $filtered.Add($l)
  }
  while ($filtered.Count -gt 0 -and ($filtered[$filtered.Count - 1] -match '^[ \t]*$' -or $filtered[$filtered.Count - 1] -match '^---[ \t]*$')) {
    $filtered.RemoveAt($filtered.Count - 1)
  }

  $out = New-Object System.Collections.Generic.List[string]
  if ($filtered.Count -gt 0) {
    $out.Add('> **From the plan header.** Its Global Constraints bind this task. The')
    $out.Add("> rest is context for the whole plan, not work for this task: your")
    $out.Add("> requirements are the Task $N section after the line of dashes.")
    $out.Add('')
    $out.AddRange($filtered)
    $out.Add('')
    $out.Add('---')
    $out.Add('')
  }
  $out.AddRange([string[]]@($lines[$start..$end]))
  return $out
}
