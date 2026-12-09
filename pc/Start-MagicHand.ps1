# Magic Hand Play - self-updating launcher
#
# Checks the git repo, updates the local copy when possible, then starts the
# kiosk. Offline (or if anything goes wrong) it launches the local copy.
# Holds a lock while the kiosk is open so an update can never run mid-game.
#
#   powershell -ExecutionPolicy Bypass -File Start-MagicHand.ps1
#   ... -DryRun        check/update only, do not launch
#   ... -NoUpdate      launch the local copy as-is
#   ... -NoSplash      no loading window
#   ... -NoLaunch      update only, do not start the kiosk
#   ... -Windowed      normal browser window instead of kiosk

param(
    [string]$AppDir,
    [string]$Branch,
    [switch]$NoUpdate,
    [switch]$DryRun,
    [switch]$NoSplash,
    [switch]$NoLaunch,
    [switch]$Windowed
)

$ErrorActionPreference = 'Continue'

# ------------------------------------------------------------------- config
$launcherDir = $PSScriptRoot
$configPath = Join-Path $launcherDir 'launcher.json'
if (Test-Path -LiteralPath $configPath) {
    try {
        $cfg = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
        if (-not $AppDir -and $cfg.appDir) { $AppDir = [string]$cfg.appDir }
        if (-not $Branch -and $cfg.branch) { $Branch = [string]$cfg.branch }
    } catch { }
}
if (-not $AppDir) { $AppDir = 'C:\MagicHand' }
if (-not $Branch) { $Branch = 'main' }

# --------------------------------------------------------------------- logging
$stateDir = Join-Path $env:LOCALAPPDATA 'MagicHand'
$logDir = Join-Path $stateDir 'logs'
try { New-Item -ItemType Directory -Force -Path $logDir | Out-Null } catch { }
$logPath = Join-Path $logDir 'launcher.log'

function Write-Log([string]$Message) {
    $line = '{0:yyyy-MM-dd HH:mm:ss}  {1}' -f (Get-Date), $Message
    try { Add-Content -LiteralPath $logPath -Value $line -Encoding UTF8 } catch { }
    if ($DryRun) { Write-Host $line }
}

try {
    if ((Test-Path -LiteralPath $logPath) -and ((Get-Item -LiteralPath $logPath).Length -gt 200KB)) {
        Remove-Item -LiteralPath $logPath -Force
    }
} catch { }

function Show-Error([string]$Message) {
    Write-Log "ERROR: $Message"
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show($Message, 'Magic Hand Play', 'OK', 'Error') | Out-Null
    } catch { }
}

# --------------------------------------------------------------------- splash
# A small, calm window while the launcher checks GitHub. It is intentionally
# indeterminate: git does not provide a reliable byte/percent signal for a
# shallow fetch, and the check is usually short.
$script:splashForm = $null
$script:splashStatus = $null
$script:splashBar = $null
$script:splashShownAt = $null

function Show-Splash([bool]$Skip) {
    if ($Skip -or $DryRun) { return }
    try {
        Add-Type -AssemblyName System.Windows.Forms
        Add-Type -AssemblyName System.Drawing
        $form = New-Object System.Windows.Forms.Form
        $form.Text = 'Magic Hand Play'
        $form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::None
        $form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
        $form.ClientSize = New-Object System.Drawing.Size(420, 150)
        $form.BackColor = [System.Drawing.Color]::FromArgb(18, 12, 26)
        $form.TopMost = $true
        $form.ShowInTaskbar = $false
        $form.ControlBox = $false

        $title = New-Object System.Windows.Forms.Label
        $title.Text = 'Magic Hand Play'
        $title.Font = New-Object System.Drawing.Font('Georgia', 15, [System.Drawing.FontStyle]::Bold)
        $title.ForeColor = [System.Drawing.Color]::FromArgb(232, 198, 128)
        $title.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
        $title.SetBounds(16, 18, 388, 30)
        $form.Controls.Add($title)

        $status = New-Object System.Windows.Forms.Label
        $status.Text = 'Checking for updates...'
        $status.Font = New-Object System.Drawing.Font('Segoe UI', 9)
        $status.ForeColor = [System.Drawing.Color]::FromArgb(190, 186, 200)
        $status.TextAlign = [System.Drawing.ContentAlignment]::MiddleCenter
        $status.SetBounds(16, 58, 388, 22)
        $form.Controls.Add($status)

        $bar = New-Object System.Windows.Forms.ProgressBar
        $bar.Style = [System.Windows.Forms.ProgressBarStyle]::Marquee
        $bar.MarqueeAnimationSpeed = 26
        $bar.SetBounds(30, 94, 360, 12)
        $form.Controls.Add($bar)

        $form.Show()
        [System.Windows.Forms.Application]::DoEvents()
        $script:splashForm = $form
        $script:splashStatus = $status
        $script:splashBar = $bar
        $script:splashShownAt = Get-Date
    } catch {
        $script:splashForm = $null
    }
}

function Write-Splash([string]$Text) {
    if (-not $script:splashForm) { return }
    try {
        $script:splashStatus.Text = $Text
        [System.Windows.Forms.Application]::DoEvents()
    } catch { $script:splashForm = $null }
}

function Wait-Splash([int]$Milliseconds) {
    if (-not $script:splashForm) { Start-Sleep -Milliseconds $Milliseconds; return }
    $until = (Get-Date).AddMilliseconds($Milliseconds)
    while ((Get-Date) -lt $until) {
        [System.Windows.Forms.Application]::DoEvents()
        Start-Sleep -Milliseconds 40
    }
}

function Close-Splash {
    if (-not $script:splashForm) { return }
    try {
        $script:splashForm.Close()
        $script:splashForm.Dispose()
        [System.Windows.Forms.Application]::DoEvents()
    } catch { $script:splashForm = $null }
    $script:splashForm = $null
    $script:splashStatus = $null
    $script:splashBar = $null
}

# ------------------------------------------------------------------------ lock
# Held for the lifetime of this script, so a second launch cannot update while
# the kiosk is running.
$lockStream = $null
try {
    $lockPath = Join-Path $stateDir 'launcher.lock'
    $lockStream = [System.IO.File]::Open($lockPath, 'OpenOrCreate', 'ReadWrite', 'None')
} catch {
    Write-Log 'Another launcher instance is running; exiting.'
    exit 0
}

Write-Log "Launcher start (appDir=$AppDir, branch=$Branch, noUpdate=$NoUpdate, dryRun=$DryRun)"

# ------------------------------------------------------------------- git update
function Find-Git {
    $cmd = Get-Command git.exe -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        "$env:ProgramFiles\Git\cmd\git.exe",
        "${env:ProgramFiles(x86)}\Git\cmd\git.exe",
        "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe"
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) { return $candidate }
    }
    return $null
}

$git = Find-Git
$updated = $false
$hasCheckout = Test-Path -LiteralPath (Join-Path $AppDir '.git')

if (-not $NoUpdate -and -not $git) {
    Write-Log 'git not found; launching the local copy.'
} elseif (-not $NoUpdate -and -not $hasCheckout) {
    Write-Log 'No git checkout; launching the local copy.'
} elseif (-not $NoUpdate) {
    Show-Splash -Skip ([bool]$NoSplash)
    Write-Splash 'Checking for updates...'

    $updateScript = @'
param($AppDir, $Branch, $GitPath)
$env:GIT_TERMINAL_PROMPT = '0'
$env:GIT_ASKPASS = 'echo'
function Result($status, $message, $before, $remote, $updated) {
    return @{
        status = $status
        message = $message
        before = $before
        remote = $remote
        updated = $updated
    }
}
try {
    if (-not (Test-Path -LiteralPath (Join-Path $AppDir '.git'))) {
        return Result 'nogit' 'No git checkout; launching the local copy.' '' '' $false
    }
    if (-not $GitPath) {
        return Result 'nogit' 'git not found; launching the local copy.' '' '' $false
    }
    $dirty = (& $GitPath -C $AppDir status --porcelain 2>$null) -join ''
    if ($dirty.Trim().Length -gt 0) {
        return Result 'dirty' 'Local files were edited; skipping update to avoid overwriting them.' '' '' $false
    }
    $before = ((& $GitPath -C $AppDir rev-parse HEAD 2>$null) -join '').Trim()
    & $GitPath -c credential.helper= -C $AppDir fetch --depth 1 origin $Branch 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        return Result 'offline' 'Offline or fetch failed; launching the local copy.' $before '' $false
    }
    $remote = ((& $GitPath -C $AppDir rev-parse "origin/$Branch" 2>$null) -join '').Trim()
    if (-not $remote -or $remote -eq $before) {
        return Result 'uptodate' "Already up to date ($before)." $before $remote $false
    }
    & $GitPath -C $AppDir reset --hard $remote 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        return Result 'resetfail' "git reset failed; keeping $before." $before $remote $false
    }
    if (-not ((Test-Path -LiteralPath (Join-Path $AppDir 'index.html')) -and (Test-Path -LiteralPath (Join-Path $AppDir 'js\app.js')))) {
        & $GitPath -C $AppDir reset --hard $before 2>&1 | Out-Null
        return Result 'rollback' "New commit $remote failed the file check; rolled back to $before." $before $remote $false
    }
    return Result 'updated' "Updated $before -> $remote" $before $remote $true
} catch {
    return Result 'error' ("Update error: " + $_.Exception.Message + "; launching the local copy.") '' '' $false
}
'@

    $ps = $null
    try {
        $ps = [powershell]::Create()
        $cmd = $ps.AddScript($updateScript)
        $null = $cmd.AddParameter('AppDir', $AppDir)
        $null = $cmd.AddParameter('Branch', $Branch)
        $null = $cmd.AddParameter('GitPath', $git)
        $handle = $ps.BeginInvoke()
        while (-not $handle.IsCompleted) {
            if ($script:splashForm) { [System.Windows.Forms.Application]::DoEvents() }
            Start-Sleep -Milliseconds 70
        }
        $result = $ps.EndInvoke($handle) | Select-Object -Last 1
        if ($result) {
            $updated = [bool]$result.updated
            Write-Log ([string]$result.message)
        } else {
            Write-Log 'Update returned no result; launching the local copy.'
        }
        if ($updated) { Write-Splash 'New version ready - starting...' }
        else { Write-Splash 'Starting Magic Hand Play...' }
        Wait-Splash 500
    } catch {
        Write-Log "Update error: $($_.Exception.Message); launching the local copy."
    } finally {
        if ($ps) { $ps.Dispose() }
    }

    # Refresh the installed launcher for the NEXT start; the running script
    # cannot replace itself mid-run, but it can stage the newer copy.
    if ($updated) {
        try {
            $installedLauncher = Join-Path $env:LOCALAPPDATA 'MagicHand\launcher'
            if ($PSScriptRoot -ieq $installedLauncher) {
                $repoLauncher = Join-Path $AppDir 'pc\Start-MagicHand.ps1'
                $selfLauncher = Join-Path $PSScriptRoot 'Start-MagicHand.ps1'
                if ((Test-Path -LiteralPath $repoLauncher) -and (Test-Path -LiteralPath $selfLauncher)) {
                    $repoHash = (Get-FileHash -LiteralPath $repoLauncher -Algorithm SHA256).Hash
                    $selfHash = (Get-FileHash -LiteralPath $selfLauncher -Algorithm SHA256).Hash
                    if ($repoHash -ne $selfHash) {
                        Copy-Item -LiteralPath $repoLauncher -Destination $selfLauncher -Force
                        $repoCmd = Join-Path $AppDir 'pc\Start-MagicHand.cmd'
                        if (Test-Path -LiteralPath $repoCmd) {
                            Copy-Item -LiteralPath $repoCmd -Destination (Join-Path $PSScriptRoot 'Start-MagicHand.cmd') -Force
                        }
                        Write-Log 'Launcher refreshed for the next start.'
                    }
                }
            }
        } catch {
            Write-Log "Launcher refresh failed: $($_.Exception.Message)"
        }
    }
}

# ---------------------------------------------------------------------- launch
$indexPath = Join-Path $AppDir 'index.html'
if (-not (Test-Path -LiteralPath $indexPath)) {
    Close-Splash
    Show-Error "Magic Hand Play is not installed at $AppDir.`n`nRun pc\Setup-TouchscreenPc.ps1 on this PC."
    exit 1
}

$url = 'file:///' + ($indexPath -replace '\\', '/')

# ------------------------------------------------------------ local web server
# YouTube refuses to play inside a page opened as a file (error 153: no
# referrer), so the kiosk is served from http://localhost instead (D44). The
# port is fixed because the browser files settings and pictures by address.
# The server only answers this machine and only serves files under $AppDir.
# If it cannot start, the kiosk falls back to file:// and only the video scene
# is affected.
$ServePort = 47615
$serverPs = $null
$serverHandle = $null

$serveScript = @'
param($Root, $Port)
$types = @{
    '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
    '.mjs' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
    '.json' = 'application/json'; '.webmanifest' = 'application/manifest+json'
    '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'
    '.gif' = 'image/gif'; '.webp' = 'image/webp'; '.ico' = 'image/x-icon'
    '.mp3' = 'audio/mpeg'; '.wav' = 'audio/wav'; '.ogg' = 'audio/ogg'
    '.glb' = 'model/gltf-binary'; '.ttf' = 'font/ttf'; '.woff' = 'font/woff'; '.woff2' = 'font/woff2'
    '.txt' = 'text/plain; charset=utf-8'
}
$rootFull = [System.IO.Path]::GetFullPath($Root).TrimEnd('\') + '\'
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
while ($listener.IsListening) {
    try { $ctx = $listener.GetContext() } catch { break }
    $res = $ctx.Response
    try {
        $rel = [System.Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
        if (-not $rel) { $rel = 'index.html' }
        $full = [System.IO.Path]::GetFullPath((Join-Path $rootFull ($rel -replace '/', '\')))
        $inside = $full.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase)
        $hidden = $rel -match '(^|/)\.'
        if ($ctx.Request.HttpMethod -notin @('GET', 'HEAD')) {
            $res.StatusCode = 405
        } elseif ($inside -and -not $hidden -and [System.IO.File]::Exists($full)) {
            $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
            $res.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
            $res.Headers['Cache-Control'] = 'no-cache'
            $bytes = [System.IO.File]::ReadAllBytes($full)
            $res.ContentLength64 = $bytes.Length
            if ($ctx.Request.HttpMethod -eq 'GET') { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
        } else {
            $res.StatusCode = 404
        }
    } catch {
        try { $res.StatusCode = 500 } catch { }
    } finally {
        try { $res.Close() } catch { }
    }
}
'@

function Test-MagicServer([int]$Port) {
    try {
        $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri "http://localhost:$Port/index.html"
        return ($r.StatusCode -eq 200 -and $r.Content -match 'Magic Hand Play')
    } catch { return $false }
}

function Start-MagicServer {
    if (Test-MagicServer $ServePort) {
        Write-Log "Local server already running on port $ServePort."
        return $true
    }
    try {
        $script:serverPs = [PowerShell]::Create()
        [void]$script:serverPs.AddScript($serveScript).AddArgument($AppDir).AddArgument($ServePort)
        $script:serverHandle = $script:serverPs.BeginInvoke()
        for ($i = 0; $i -lt 20; $i++) {
            Start-Sleep -Milliseconds 150
            if (Test-MagicServer $ServePort) {
                Write-Log "Local server started on http://localhost:$ServePort/."
                return $true
            }
            if ($script:serverHandle.IsCompleted) { break }
        }
        $why = ($script:serverPs.Streams.Error | Select-Object -First 1)
        Write-Log "Local server did not start ($why); using file://."
    } catch {
        Write-Log "Local server failed: $($_.Exception.Message); using file://."
    }
    Stop-MagicServer
    return $false
}

function Stop-MagicServer {
    if ($script:serverPs) {
        try { $script:serverPs.Stop() } catch { }
        try { $script:serverPs.Dispose() } catch { }
        $script:serverPs = $null
    }
}

Close-Splash

if ($DryRun) {
    Write-Log "Dry run complete (updated=$updated). Would launch $url"
    exit 0
}

if ($NoLaunch) {
    Write-Log "NoLaunch complete (updated=$updated)."
    exit 0
}

function Find-Edge {
    $candidates = @(
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) { return $candidate }
    }
    return $null
}

if (Start-MagicServer) { $url = "http://localhost:$ServePort/index.html" }

$edge = Find-Edge
if ($Windowed -or -not $edge) {
    Write-Log 'Opening in the default browser.'
    Start-Process -FilePath $url
    # A normal browser window cannot be waited on; keep serving until it is
    # closed and this window is closed (or for good when no server started).
    if ($script:serverPs) {
        Write-Log 'Serving until this launcher is closed.'
        while (-not $script:serverHandle.IsCompleted) { Start-Sleep -Seconds 2 }
    }
    exit 0
}

$profileDir = Join-Path $stateDir 'kiosk-profile'
try { New-Item -ItemType Directory -Force -Path $profileDir | Out-Null } catch { }

$arguments = @(
    '--kiosk', $url,
    '--edge-kiosk-type=fullscreen',
    "--user-data-dir=$profileDir",
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-pinch',
    '--overscroll-history-navigation=0',
    '--autoplay-policy=no-user-gesture-required'
)

Write-Log 'Starting kiosk.'
try {
    $proc = Start-Process -FilePath $edge -ArgumentList $arguments -PassThru
    if ($proc) { $proc.WaitForExit() }
    # Edge can hand the window to a child process and return early; keep the
    # server alive while any Edge process still uses the kiosk profile.
    if ($script:serverPs) {
        $leaf = Split-Path $profileDir -Leaf
        while ($true) {
            $alive = Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
                Where-Object { $_.CommandLine -and ($_.CommandLine.Contains($profileDir) -or $_.CommandLine.Contains($leaf)) }
            if (-not $alive) { break }
            Start-Sleep -Seconds 2
        }
    }
    Write-Log 'Kiosk exited.'
} catch {
    Stop-MagicServer
    Show-Error "Could not start Microsoft Edge: $($_.Exception.Message)"
    exit 1
}
Stop-MagicServer

if ($lockStream) { $lockStream.Dispose() }
exit 0
