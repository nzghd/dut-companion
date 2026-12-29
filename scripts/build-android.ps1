# Use from the repository root in PowerShell 7. APKs are for local testing only.
[CmdletBinding()]
param(
    [ValidateSet('release','benchmark','clock')][string]$Target = 'release',
    [ValidateSet('arm64-v8a','x86_64','armeabi-v7a','x86')][string[]]$Abi,
    [switch]$Offline,
    [string]$SdkPath,
    [string]$JdkPath
)
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'env.ps1')
. (Join-Path $PSScriptRoot 'android-env.ps1') -SdkPath $SdkPath -JdkPath $JdkPath
$env:EXPO_OFFLINE = '1'
$env:NODE_ENV = 'production'
$env:GRADLE_OPTS = '-Dorg.gradle.jvmargs=-Xmx4096m'
if (!$Abi) {
    $Abi = if ($Target -eq 'release') { @('arm64-v8a','armeabi-v7a','x86_64') } else { @('x86_64') }
}
$android = Join-Path $dutRoot 'apps/mobile/android'
$artifacts = Join-Path $dutRoot 'artifacts'
$evidence = Join-Path $dutRoot 'docs/evidence/build'
$testOnly = $Target -ne 'release'
$package = 'org.studenttrail.dutcompanion'
if ($testOnly) { $package += '.' + $Target }
$tools = Join-Path $env:ANDROID_HOME 'build-tools/37.0.0'
$log = Join-Path $dutWork "build-$Target.log"
function Assert-DutBuildStep([string]$Name) {
    if ($LASTEXITCODE -ne 0) { throw "Failed: $Name, exit $LASTEXITCODE" }
}
Push-Location -LiteralPath $dutRoot
try {
    [void][IO.Directory]::CreateDirectory($evidence)
    [void][IO.Directory]::CreateDirectory($artifacts)
    & node scripts/build-reader.mjs
    Assert-DutBuildStep 'Offline PDF reader'
    if (!(Test-Path -LiteralPath $android)) {
        & pnpm --filter @dut/mobile exec expo prebuild --platform android --no-install
        Assert-DutBuildStep 'Expo prebuild'
    }
    if (!(Test-Path -LiteralPath (Join-Path $android 'app/src/release/AndroidManifest.xml'))) {
        throw 'Use Expo prebuild in a fresh checkout. Keep any hand-edited native project separately.'
    }
    & (Join-Path $PSScriptRoot 'android-incremental.ps1')
    $arguments = @(':app:assembleRelease','--max-workers=4','--console=plain',
        ('-PreactNativeArchitectures=' + ($Abi -join ',')), '-Pandroid.enableMinifyInReleaseBuilds=false')
    $arguments += @('--init-script','../../../scripts/notices/inputs.gradle')
    if ($Offline) { $arguments += '--offline' }
    if ($testOnly) { $arguments += @('--init-script','../../../scripts/android-benchmark.gradle') }
    if ($Target -eq 'clock') { $arguments += '-PdutClock=true' }
    Write-Host "Gradle $Target $Abi. Build log $log"
    Set-Location -LiteralPath $android
    & ./gradlew.bat @arguments *> $log
    $code = $LASTEXITCODE
    Get-Content -LiteralPath $log -Tail 10
    if ($code) { throw "Gradle failed ($code). Full log at $log" }
    Set-Location -LiteralPath $dutRoot
    $apk = Join-Path $android 'app/build/outputs/apk/release/app-release.apk'
    $badging = & (Join-Path $tools 'aapt2.exe') dump badging $apk
    Assert-DutBuildStep 'read APK metadata'
    if ($badging[0] -notmatch ("^package: name='" + [regex]::Escape($package) + "'") -or
        ($badging -match '^application-debuggable')) { throw 'Wrong package or debug build' }
    $architectures = $badging -match '^native-code:'
    foreach ($arch in $Abi) { if (!($architectures -match [regex]::Escape("'$arch'"))) { throw "Missing ABI $arch" } }
    $permissions = @($badging -match '^uses-permission:' | ForEach-Object { ($_ -split "'")[1] })
    # The only new permission in 1.2 is for opt-in tutoring. Never accept an old offline-only
    # release manifest silently, as confirmed calls would fail after a local upgrade.
    if ('android.permission.INTERNET' -notin $permissions) {throw 'Update the generated release manifest using Expo prebuild in a fresh checkout for 1.2.'}
    $allowed = @('android.permission.INTERNET','android.permission.RECEIVE_BOOT_COMPLETED','android.permission.ACCESS_NETWORK_STATE',
        'android.permission.POST_NOTIFICATIONS','android.permission.VIBRATE','android.permission.WAKE_LOCK',
        "$package.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION")
    $extra = @($permissions | Where-Object { $_ -notin $allowed })
    if ($extra.Count) { throw "Unreviewed release permissions $extra" }
    $signature = & (Join-Path $tools 'apksigner.bat') verify --verbose $apk
    Assert-DutBuildStep 'verify APK signature'
    $js = & node scripts/verify-bundle.mjs $Target
    Assert-DutBuildStep 'verify Metro entry'
    $expo = (Get-Content apps/mobile/app.json -Raw | ConvertFrom-Json).expo
    $version = $expo.version
    if (!$testOnly -and (!$badging[0].Contains("versionName='$version'") -or
        !$badging[0].Contains("versionCode='$($expo.android.versionCode)'"))) {
        throw 'APK version name or code disagrees with app.json. Refresh the native Android project.'
    }
    $file = if ($testOnly) { Join-Path $dutWork "$Target-m4.apk" } else { Join-Path $artifacts "dut-companion-$version-android.apk" }
    Copy-Item -LiteralPath $apk -Destination $file -ErrorAction Stop
    $digest = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
    $record = [ordered]@{
        target = $Target
        name = [IO.Path]::GetFileName($file)
        recordedUtc = [DateTime]::UtcNow.ToString('o')
        version = $version
        package = $package
        bytes = (Get-Item -LiteralPath $file).Length
        sha256 = $digest
        abi = @($Abi)
        debuggable = $false
        signing = 'Expo template local test signing. Not for distribution.'
        verified = @($signature -match '^Verified using')
        manifest = @($badging -match '^(package:|minSdkVersion:|targetSdkVersion:|native-code:|launchable-activity:)')
        permissions = $permissions
        bundle = ($js | ConvertFrom-Json)
        gradle = @((Get-Content -LiteralPath $log) -match '^BUILD SUCCESSFUL|^Android Bundled|^\d+ actionable tasks')
    }
    $record | ConvertTo-Json -Depth 7 | Set-Content -LiteralPath (Join-Path $evidence "$Target.json") -Encoding utf8
    if (!$testOnly) {
        "$digest  $([IO.Path]::GetFileName($file))" | Set-Content -LiteralPath "$file.sha256" -Encoding ascii
    }
    Write-Host "Verified $file SHA-256 $digest"
} finally { Pop-Location }
