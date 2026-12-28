# Run after build-android.ps1 -Target release. Compare the actual APK contents with generated Hermes bytes.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$build=Get-Content -LiteralPath (Join-Path $root 'docs/evidence/build/release.json') -Raw|ConvertFrom-Json
if ($build.target -ne 'release' -or $build.name -notmatch '^dut-companion-[0-9.]+-android\.apk$') { throw 'No release metadata.' }
$apk=Join-Path $root ('artifacts/'+$build.name)
$compiled=Join-Path $root 'apps/mobile/android/app/build/generated/assets/react/release/index.android.bundle'
$apkHash=(Get-FileHash -Algorithm SHA256 -LiteralPath $apk).Hash
if ($apkHash -ne $build.sha256) { throw 'APK does not match build manifest.' }
if ($build.debuggable -ne $false -or $build.bundle.expected -ne 'index.ts' -or $build.bundle.testEntries.Count -ne 0 -or
    'android.permission.INTERNET' -notin $build.permissions) { throw 'Unexpected release configuration.' }
# 1.2 adds one permission for explicitly confirmed AI tutoring. No other broad permissions.
$allow = @('android.permission.INTERNET','android.permission.VIBRATE','android.permission.ACCESS_NETWORK_STATE',
  'android.permission.RECEIVE_BOOT_COMPLETED','android.permission.POST_NOTIFICATIONS','android.permission.WAKE_LOCK',
  'org.studenttrail.dutcompanion.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION')
foreach ($permission in $build.permissions) {
  if ($permission -notin $allow) { throw "Unexpected Android permission $permission" }
}
$zip=[IO.Compression.ZipFile]::OpenRead($apk)
try {
    $js=$zip.GetEntry('assets/index.android.bundle')
    if (!$js) { throw 'No Hermes bundle.' }
    $stream=$js.Open()
    try { $hash = [Convert]::ToHexString([System.Security.Cryptography.SHA256]::HashData($stream)) }
    finally { $stream.Dispose() }
    if ($hash -ne (Get-FileHash -LiteralPath $compiled -Algorithm SHA256).Hash) { throw 'APK bytecode differs from the compiled entry.' }
    $worker=$zip.GetEntry('assets/dut-reader.js')
    if (!$worker) {throw 'Missing offline PDF reader in APK.'}
    $stream=$worker.Open()
    try { $workerHash=[Convert]::ToHexString([System.Security.Cryptography.SHA256]::HashData($stream)) }
    finally { $stream.Dispose() }
    if ($workerHash -ne (Get-FileHash -LiteralPath (Join-Path $root 'apps/mobile/public/dut-reader.js')).Hash) {throw 'Android and web readers differ.'}
    $abis=[ordered]@{}
    foreach ($abi in $build.abi) {
        $names=@($zip.Entries | Where-Object {$_.FullName.StartsWith("lib/$abi/") -and $_.Name.EndsWith('.so')} | ForEach-Object { $_.Name } | Sort-Object)
        if ($names.Count -eq 0 -or 'libhermesvm.so' -notin $names -or 'libreactnative.so' -notin $names) { throw "Incomplete native ABI $abi" }
        $abis[$abi]=$names
    }
    if ($zip.Entries.FullName -match '(^|/)(test/fixtures|\.env|.*\.keystore|adbkey|\.work|local\.properties|[^/]*\.map)$') { throw 'Unexpected test or private file in release APK' }
    $summary=[ordered]@{
        apk=$build.name
        sha256=$apkHash
        readerSha256=$workerHash
        bytecodeSha256=$hash
        bytecodeBytes=$js.Length
        generatedBundleMatchesApk=$true
        entry=$build.bundle.expected
        nativeLibraries=$abis
        signature='See build/release.json'
    }
    $summary | ConvertTo-Json -Depth 5 |Set-Content -LiteralPath (Join-Path $root 'docs/evidence/M4/apk-contents.json') -Encoding utf8
    Write-Output "Matched $($js.Length) bytes of Hermes bytecode and $($abis.Count) native ABIs. SHA-256 $hash"
} finally { $zip.Dispose() }
