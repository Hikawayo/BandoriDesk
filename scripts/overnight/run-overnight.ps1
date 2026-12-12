#requires -Version 5.1
[CmdletBinding()]
param(
    [int]$MaxRounds = 6,
    [string]$Branch = ("auto-polish/" + (Get-Date -Format "yyyyMMdd")),
    [string]$AgentCmd = $env:BANDORI_AGENT_CMD,
    [switch]$InspectOnly,
    [switch]$RequireCargo,
    [string]$CargoTarget = ""
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()
$env:PYTHONUTF8 = "1"

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $RepoRoot

function Invoke-Git {
    param([string[]]$Args)
    $out = & git @Args 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "git $($Args -join ' ') failed: $out"
    }
    return $out
}

function Test-ReadOnlyPaths {
    param([string]$BaseSha)
    $changed = @()
    $changed += & git diff --name-only $BaseSha
    $changed += & git ls-files --others --exclude-standard
    $lockedPrefixes = @(
        "src-tauri/",
        "pipeline/",
        ".github/",
        "src/assets/bundled/"
    )
    $lockedExact = @("package.json", "package-lock.json")

    foreach ($p in $changed) {
        if ([string]::IsNullOrWhiteSpace($p)) { continue }
        $norm = $p -replace "\\", "/"
        if ($lockedExact -contains $norm) {
            Write-Warning "[GATE FAIL] Read-only file modified: $norm"
            return $false
        }
        foreach ($prefix in $lockedPrefixes) {
            if ($norm.StartsWith($prefix)) {
                Write-Warning "[GATE FAIL] Read-only path modified: $norm"
                return $false
            }
        }
    }
    return $true
}

function Invoke-CargoGate {
    $cargoCmd = Get-Command cargo -ErrorAction SilentlyContinue
    if (-not $cargoCmd) {
        if ($RequireCargo) {
            Write-Warning "[GATE FAIL] cargo not found on PATH"
            return $false
        }
        Write-Host "[SKIP] cargo not installed; skipping cargo check"
        Add-Content -Path ".overnight/GATE_NOTES.txt" -Value "cargo_check: skipped (no cargo)"
        return $true
    }

    $cargoArgs = @("check", "--manifest-path", "src-tauri/Cargo.toml")
    if (-not [string]::IsNullOrWhiteSpace($CargoTarget)) {
        $cargoArgs += @("--target", $CargoTarget)
    }
    $logFile = ".overnight/cargo_check.log"
    & cargo @cargoArgs *> $logFile
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[PASS] cargo check"
        return $true
    }
    Get-Content $logFile | Write-Host
    return $false
}

function Invoke-Rollback {
    param([string]$BaseSha, [int]$RoundNum, [string]$Reason)
    & git reset --hard $BaseSha | Out-Null
    & git clean -fd -e .overnight | Out-Null
    Add-Content -Path ".overnight/REVERT_LOG.md" -Value "- Round $RoundNum reverted ($Reason)"
    Write-Warning "[REVERTED] Round $RoundNum rolled back to $BaseSha ($Reason)"
}

$PythonExe = if (Get-Command python -ErrorAction SilentlyContinue) { "python" } else { "python3" }

$dirty = & git status --porcelain
if (-not [string]::IsNullOrWhiteSpace(($dirty -join ""))) {
    throw "Working tree is dirty. Commit or stash changes before running overnight polish."
}

$currentBranch = (& git rev-parse --abbrev-ref HEAD).Trim()
if ($currentBranch -eq "main" -or $currentBranch -eq "master") {
    & git show-ref --verify --quiet "refs/heads/$Branch"
    if ($LASTEXITCODE -eq 0) {
        Invoke-Git @("checkout", $Branch) | Out-Null
    } else {
        Invoke-Git @("checkout", "-b", $Branch) | Out-Null
    }
} else {
    $Branch = $currentBranch
}

$BaseSha = (& git rev-parse HEAD).Trim()
New-Item -ItemType Directory -Force -Path ".overnight" | Out-Null
if (Test-Path ".overnight/CONVERGED") { Remove-Item ".overnight/CONVERGED" -Force }

if (-not $InspectOnly -and [string]::IsNullOrWhiteSpace($AgentCmd)) {
    if (Get-Command claude -ErrorAction SilentlyContinue) {
        $AgentCmd = "claude --print"
    } elseif (Get-Command codex -ErrorAction SilentlyContinue) {
        $AgentCmd = "codex exec -"
    } elseif (Get-Command agy -ErrorAction SilentlyContinue) {
        $AgentCmd = "agy run"
    } else {
        throw "No agent CLI found (claude/codex/agy) and -AgentCmd / BANDORI_AGENT_CMD not provided. Pass -InspectOnly to run inspection alone."
    }
}

$keptCount = 0
$revertCount = 0
$roundsRun = 0

for ($round = 1; $round -le $MaxRounds; $round++) {
    $roundsRun = $round
    $roundBaseSha = (& git rev-parse HEAD).Trim()
    $roundDir = ".overnight/round-$round"
    $beforeDir = "$roundDir/before"
    $afterDir = "$roundDir/after"
    New-Item -ItemType Directory -Force -Path $roundDir | Out-Null

    Write-Host "=== Round $round/$MaxRounds (base $roundBaseSha) ==="
    & $PythonExe scripts/overnight/inspect_ui.py --out-dir $beforeDir --gate | Out-Host

    if ($InspectOnly) {
        Write-Host "[INFO] -InspectOnly finished; screenshots saved to $beforeDir"
        break
    }

    $promptFile = "$roundDir/prompt.txt"
    $promptText = @"
请严格阅读并执行以下文件中的 BandoriDesk 过夜迭代规范：
- 规范文件：scripts/overnight/program.md
- 项目记忆：PROJECT_MEMORY.md
- 本轮巡检结果：$beforeDir/report.json 与 $beforeDir/*.png
- 历史待办：.overnight/UX_BACKLOG.md（如存在）

当前处于 Round $round/$MaxRounds，分支 $Branch（基线 $roundBaseSha）。
请审阅 $beforeDir 截图并更新 .overnight/UX_BACKLOG.md：
- 若已无 P0/P1 且 P2 收益极低，请创建 .overnight/CONVERGED 文件写明收敛原因并结束，不要凑数改动；
- 否则只认领 1 个（最多 2 个紧密关联的）最高优先级条目，在 Writable Scope 内做最小修复，并用一句话说明假设；
- 严禁修改 src-tauri/**、pipeline/**、.github/**、src/assets/bundled/**、package.json；
- 外层脚本会在你结束后自动执行 npm run build、cargo check、after 截图门禁及原子提交或自动回滚。
"@
    [System.IO.File]::WriteAllText((Join-Path $RepoRoot $promptFile), $promptText, [System.Text.UTF8Encoding]::new($false))

    try {
        Get-Content -Raw $promptFile | cmd /c $AgentCmd
        if ($LASTEXITCODE -ne 0) {
            Invoke-Rollback -BaseSha $roundBaseSha -RoundNum $round -Reason "agent exited $LASTEXITCODE"
            $revertCount++
            continue
        }
    } catch {
        Invoke-Rollback -BaseSha $roundBaseSha -RoundNum $round -Reason $_.Exception.Message
        $revertCount++
        continue
    }

    if (Test-Path ".overnight/CONVERGED") {
        Write-Host "[CONVERGED] $(Get-Content -Raw '.overnight/CONVERGED')"
        break
    }

    $headNow = (& git rev-parse HEAD).Trim()
    $statusNow = (& git status --porcelain) -join ""
    if ([string]::IsNullOrWhiteSpace($statusNow) -and $headNow -eq $roundBaseSha) {
        Write-Host "[INFO] No code changes made in Round $round; stopping early."
        break
    }

    if (-not (Test-ReadOnlyPaths -BaseSha $roundBaseSha)) {
        Invoke-Rollback -BaseSha $roundBaseSha -RoundNum $round -Reason "modified read-only path"
        $revertCount++
        continue
    }

    & npm run build *> "$roundDir/build.log"
    if ($LASTEXITCODE -ne 0) {
        Get-Content "$roundDir/build.log" | Write-Host
        Invoke-Rollback -BaseSha $roundBaseSha -RoundNum $round -Reason "npm run build failed"
        $revertCount++
        continue
    }

    if (-not (Invoke-CargoGate)) {
        Invoke-Rollback -BaseSha $roundBaseSha -RoundNum $round -Reason "cargo check failed"
        $revertCount++
        continue
    }

    & $PythonExe scripts/overnight/inspect_ui.py --out-dir $afterDir --gate
    if ($LASTEXITCODE -ne 0) {
        Invoke-Rollback -BaseSha $roundBaseSha -RoundNum $round -Reason "Playwright/pixel gate failed"
        $revertCount++
        continue
    }

    $pendingStatus = (& git status --porcelain) -join ""
    if (-not [string]::IsNullOrWhiteSpace($pendingStatus)) {
        Invoke-Git @("add", "-A") | Out-Null
        Invoke-Git @("commit", "-m", "polish(overnight): round $round ux & visual polish") | Out-Null
    }
    $keptCount++
    $newSha = (& git rev-parse --short HEAD).Trim()
    Write-Host "[KEPT] Round $round passed all gates at $newSha"
}

$HeadSha = (& git rev-parse HEAD).Trim()
$ReportPath = ".overnight/MORNING_REPORT.md"
if (-not $InspectOnly -and -not (Test-Path $ReportPath)) {
    $dateStr = Get-Date -Format "yyyy-MM-dd"
    $commits = (& git log --oneline "$BaseSha..$HeadSha") | ForEach-Object { "- $_" }
    $revertLog = if (Test-Path ".overnight/REVERT_LOG.md") { Get-Content -Raw ".overnight/REVERT_LOG.md" } else { "- 无" }
    $reportContent = @"
# BandoriDesk 过夜迭代报告（$dateStr）

- 分支：``$Branch``（基线 ``$($BaseSha.Substring(0,7))`` -> 当前 ``$($HeadSha.Substring(0,7))``）
- 执行概况：共跑 $roundsRun 轮｜保留 $keptCount 个 Commit｜回滚 $revertCount 次

## 已保留改动
$($commits -join "`n")

## 回滚记录
$revertLog
"@
    [System.IO.File]::WriteAllText((Join-Path $RepoRoot $ReportPath), $reportContent, [System.Text.UTF8Encoding]::new($false))
}

Write-Host "Done. Branch=$Branch Base=$($BaseSha.Substring(0,7)) Head=$($HeadSha.Substring(0,7)) Kept=$keptCount Reverted=$revertCount"
