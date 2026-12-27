# Ninja 1.12 on some Windows hosts reads cached prefab header paths with a MAX_PATH guard.
# Invalidate only generated dependency indexes that really contain an overlong include.
# Affected C++ objects will be recompiled. No registry, SDK, or dependency files are patched.
$projectRoot = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot))
$backupRoot = [IO.Path]::GetFullPath((Join-Path $projectRoot '.work/ninja-history'))
if (!$backupRoot.StartsWith($projectRoot + '\', [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Unexpected Ninja archive location'
}
foreach ($folder in @('node_modules/react-native-screens/android/.cxx','apps/mobile/android/app/.cxx')) {
    $base = [IO.Path]::GetFullPath((Join-Path $projectRoot $folder))
    if (!(Test-Path -LiteralPath $base -PathType Container)) { continue }
    foreach ($config in Get-ChildItem -LiteralPath $base -Directory) {
        foreach ($hash in Get-ChildItem -LiteralPath $config.FullName -Directory) {
            foreach ($abi in Get-ChildItem -LiteralPath $hash.FullName -Directory) {
                $deps = [IO.Path]::GetFullPath((Join-Path $abi.FullName '.ninja_deps'))
                if (!$deps.StartsWith($base + '\', [StringComparison]::OrdinalIgnoreCase) -or
                    !(Test-Path -LiteralPath $deps -PathType Leaf)) { continue }
                $binary = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($deps))
                if ($binary -match '[A-Za-z]:[\\/][ -~]{257,}\.h') {
                    [void][IO.Directory]::CreateDirectory($backupRoot)
                    $backup = Join-Path $backupRoot ([guid]::NewGuid().ToString() + '.deps')
                    Move-Item -LiteralPath $deps -Destination $backup -ErrorAction Stop
                    Write-Host "Regenerating long-path Ninja dependency index for $folder $($abi.Name)"
                }
            }
        }
    }
}
