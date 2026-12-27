# Dot-source this file from a fresh Windows PowerShell session.
# All settings apply to this process and its children only. No SDK license is accepted here.
[CmdletBinding()]
param(
    [switch] $ForEmulator,
    [string] $JdkPath,
    [string] $SdkPath
)

$dutAndroidRoot = Split-Path -Parent $PSScriptRoot
$dutAndroidWork = Join-Path $dutAndroidRoot '.work'
if (-not $JdkPath) {
    $JdkPath = Join-Path $dutAndroidWork 'jdk'
    if (-not (Test-Path -LiteralPath (Join-Path $JdkPath 'bin/javac.exe')) -and $env:JAVA_HOME) {
        $JdkPath = $env:JAVA_HOME
    }
}
if (-not $SdkPath) {
    $SdkPath = Join-Path $dutAndroidWork 'android-sdk'
    if (-not (Test-Path -LiteralPath (Join-Path $SdkPath 'cmdline-tools/latest/bin/sdkmanager.bat')) -and $env:ANDROID_HOME) {
        $SdkPath = $env:ANDROID_HOME
    }
}
foreach ($dutTool in 'java.exe', 'javac.exe', 'jlink.exe', 'jar.exe') {
    if (-not (Test-Path -LiteralPath (Join-Path $JdkPath "bin/$dutTool") -PathType Leaf)) {
        throw "Use a full JDK 17 via -JdkPath or JAVA_HOME. Missing $dutTool in $JdkPath."
    }
}
$env:JAVA_HOME = (Resolve-Path -LiteralPath $JdkPath).Path
$env:ANDROID_HOME = $env:ANDROID_SDK_ROOT = [System.IO.Path]::GetFullPath($SdkPath)
$env:GRADLE_USER_HOME = Join-Path $dutAndroidWork 'gradle'
# Keep the upgrade fixture intact while validating first install on a blank profile.
$profileFolder = if ($ForEmulator -and $env:DUT_QA_INSTANCE -eq 'fresh101') { 'avd-101' } else { 'android-home' }
$env:HOME = $env:USERPROFILE = $env:ANDROID_SDK_HOME = Join-Path $dutAndroidWork $profileFolder
$env:HOMEDRIVE = [System.IO.Path]::GetPathRoot($env:USERPROFILE).TrimEnd('\')
$env:HOMEPATH = $env:USERPROFILE.Substring($env:HOMEDRIVE.Length)
$env:APPDATA = Join-Path $env:HOME 'AppData/Roaming'
$env:LOCALAPPDATA = Join-Path $env:HOME 'AppData/Local'
$env:ANDROID_EMULATOR_HOME = $env:ANDROID_USER_HOME = Join-Path $env:HOME '.android'
$env:ANDROID_AVD_HOME = Join-Path $env:ANDROID_USER_HOME 'avd'
$env:TMPDIR = $env:TMP = $env:TEMP = Join-Path $dutAndroidWork 'android-tmp'
$env:EXPO_NO_TELEMETRY = '1'
$env:CI = '1'
$env:ANDROID_SDKMANAGER_OPTS = '-Dfile.encoding=UTF-8'
$env:JAVA_TOOL_OPTIONS = '-Dfile.encoding=UTF-8 "-Duser.home=' + $env:HOME + '" "-Djava.io.tmpdir=' + $env:TEMP + '"'
foreach ($dutDir in $env:GRADLE_USER_HOME, $env:HOME, $env:APPDATA, $env:LOCALAPPDATA, $env:ANDROID_USER_HOME, $env:ANDROID_AVD_HOME, $env:TEMP) {
    [void][System.IO.Directory]::CreateDirectory($dutDir)
}
# Keep native object paths short on Windows hosts that do not enable long paths.
[Environment]::SetEnvironmentVariable('ORG_GRADLE_PROJECT_android.cmakeVersion', '3.31.6', 'Process')
[Environment]::SetEnvironmentVariable('ORG_GRADLE_PROJECT_expo.android.cmakeObjectPathMax', '245', 'Process')
# Do not auto-download tools into a developer's existing Android SDK.
[Environment]::SetEnvironmentVariable('ORG_GRADLE_PROJECT_android.builder.sdkDownload', 'false', 'Process')
$dutBins = @(
    (Join-Path $env:JAVA_HOME 'bin'),
    (Join-Path $env:ANDROID_HOME 'cmdline-tools/latest/bin'),
    (Join-Path $env:ANDROID_HOME 'platform-tools'),
    (Join-Path $env:ANDROID_HOME 'emulator'),
    (Join-Path $env:ANDROID_HOME 'build-tools/37.0.0'),
    (Join-Path $env:GRADLE_USER_HOME 'portable/bin')
)
$env:Path = (($dutBins + ($env:Path -split ';')) | Select-Object -Unique) -join ';'
if ($ForEmulator) {
    # Use scripts/android-emulator.ps1 start to launch the dedicated adb server.
    $env:ANDROID_ADB_SERVER_PORT = '5057'
    $env:ADB_SERVER_SOCKET = 'tcp:localhost:5057'
    $env:ANDROID_SERIAL = 'emulator-5568'
    $env:ADB_MDNS_AUTO_CONNECT = '0'
    $env:ADB_VENDOR_KEYS = Join-Path $env:ANDROID_USER_HOME 'adbkey'
    $env:ANDROID_ADB_LOG_PATH = Join-Path $env:TEMP 'adb.log'
    # Do not scan unrelated local emulators. DutApi36 registers with our adb port on boot.
    $env:ADB_LOCAL_TRANSPORT_MAX_PORT = '5553'
}
