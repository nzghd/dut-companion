# Dot-source from PowerShell. All caches stay in this checkout, including Expo's home.
$dutRoot = Split-Path -Parent $PSScriptRoot
$dutWork = Join-Path $dutRoot '.work'
foreach ($folder in 'tmp', 'cache', 'home', 'pnpm', 'cache/local', 'cache/roaming', 'cache/config', 'cache/state') {
    [void][System.IO.Directory]::CreateDirectory((Join-Path $dutWork $folder))
}
$env:TMP = $env:TEMP = $env:TMPDIR = Join-Path $dutWork 'tmp'
$env:USERPROFILE = $env:HOME = Join-Path $dutWork 'home'
$env:LOCALAPPDATA = Join-Path $dutWork 'cache/local'
$env:APPDATA = Join-Path $dutWork 'cache/roaming'
$env:XDG_CACHE_HOME = Join-Path $dutWork 'cache'
$env:XDG_CONFIG_HOME = Join-Path $dutWork 'cache/config'
$env:XDG_STATE_HOME = Join-Path $dutWork 'cache/state'
$env:PNPM_HOME = Join-Path $dutWork 'pnpm'
$env:PNPM_CONFIG_STORE_DIR = Join-Path $dutWork 'store'
$env:npm_config_cache = Join-Path $dutWork 'cache/npm'
$env:COREPACK_HOME = Join-Path $dutWork 'cache/corepack'
$env:EXPO_NO_TELEMETRY = '1'
$env:EXPO_NO_GIT_STATUS = '1'
$env:CI = '1'
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $dutWork 'cache/browsers'
$env:PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD = '1'
$env:Path = (Join-Path $dutRoot 'node_modules/.bin') + ';' + $env:Path
