$ErrorActionPreference = "Stop"

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot

Write-Host "=== Rebill Signed Release Build ===" -ForegroundColor Cyan

# 1. Verify signing files exist (never build an unsigned release)
$KeystorePath = Join-Path $ProjectRoot "android\release.keystore"
$KeystoreProps = Join-Path $ProjectRoot "android\keystore.properties"
if (-not (Test-Path $KeystorePath) -or -not (Test-Path $KeystoreProps)) {
  throw "Missing android\release.keystore or android\keystore.properties. Refusing to build an unsigned release APK."
}

# 2. Verify APP_VERSION in src/config/release.ts matches versionName in android/app/build.gradle
$ReleaseTs = Get-Content (Join-Path $ProjectRoot "src\config\release.ts") -Raw
$BuildGradle = Get-Content (Join-Path $ProjectRoot "android\app\build.gradle") -Raw

if ($ReleaseTs -notmatch "APP_VERSION\s*=\s*['""]([^'""]+)['""]") {
  throw "Could not read APP_VERSION from src/config/release.ts"
}
$TsVersion = $Matches[1]

if ($BuildGradle -notmatch 'versionName\s+["'']([^"'']+)["'']') {
  throw "Could not read versionName from android/app/build.gradle"
}
$GradleVersion = $Matches[1]

if ($BuildGradle -match 'versionCode\s+(\d+)') {
  $VersionCode = $Matches[1]
} else {
  $VersionCode = "unknown"
}

if ($TsVersion -ne $GradleVersion) {
  throw "Version mismatch! src/config/release.ts APP_VERSION='$TsVersion' != android/app/build.gradle versionName='$GradleVersion'"
}

Write-Host "Version verified: v$GradleVersion (versionCode $VersionCode)" -ForegroundColor Green

# 3. Ensure JAVA_HOME points to JDK 17 if not already configured
if (-not $env:JAVA_HOME -or -not (Test-Path (Join-Path $env:JAVA_HOME "bin\java.exe"))) {
  $CandidateJdk = Join-Path $env:USERPROFILE ".jdks\jdk-17"
  if (Test-Path (Join-Path $CandidateJdk "bin\java.exe")) {
    $env:JAVA_HOME = $CandidateJdk
    $env:PATH = "$CandidateJdk\bin;$env:PATH"
  }
}
Write-Host "JAVA_HOME: $env:JAVA_HOME"

# 4. Type-check and build web bundle
Write-Host "`n[1/4] Running tsc -b & vite build..." -ForegroundColor Yellow
npx.cmd tsc -b
if ($LASTEXITCODE -ne 0) { throw "TypeScript check (tsc -b) failed." }

npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Web build (npm run build) failed." }

# 5. Sync Capacitor Android project
Write-Host "`n[2/4] Running npx cap sync android..." -ForegroundColor Yellow
npx.cmd cap sync android
if ($LASTEXITCODE -ne 0) { throw "npx cap sync android failed." }

# 6. Build signed release APK
Write-Host "`n[3/4] Running gradlew.bat assembleRelease..." -ForegroundColor Yellow
Push-Location (Join-Path $ProjectRoot "android")
try {
  .\gradlew.bat assembleRelease
  if ($LASTEXITCODE -ne 0) { throw "gradlew.bat assembleRelease failed." }
} finally {
  Pop-Location
}

# 7. Copy signed APK to release-apk\Rebill-v{versionName}.apk
$BuiltApk = Join-Path $ProjectRoot "android\app\build\outputs\apk\release\app-release.apk"
if (-not (Test-Path $BuiltApk)) {
  throw "Expected signed APK not found at: $BuiltApk"
}

$OutDir = Join-Path $ProjectRoot "release-apk"
if (-not (Test-Path $OutDir)) {
  New-Item -ItemType Directory -Path $OutDir | Out-Null
}
$DestApk = Join-Path $OutDir "Rebill-v$GradleVersion.apk"
Copy-Item -Path $BuiltApk -Destination $DestApk -Force

# 8. Verify APK signature with apksigner
Write-Host "`n[4/4] Verifying APK signature..." -ForegroundColor Yellow
$BuildToolsRoot = Join-Path $env:LOCALAPPDATA "Android\Sdk\build-tools"
$ApkSigner = Get-ChildItem -Path $BuildToolsRoot -Filter "apksigner.bat" -Recurse -ErrorAction SilentlyContinue |
  Sort-Object FullName -Descending |
  Select-Object -First 1 -ExpandProperty FullName

if ($ApkSigner) {
  & $ApkSigner verify --print-certs $DestApk
  if ($LASTEXITCODE -ne 0) { throw "apksigner verification failed!" }
} else {
  Write-Warning "apksigner.bat not found under $BuildToolsRoot - skipped signature print."
}

$SizeMB = [Math]::Round((Get-Item $DestApk).Length / 1MB, 2)
Write-Host "`n=== Release Build Complete ===" -ForegroundColor Green
Write-Host "APK Path    : $DestApk"
Write-Host "Size        : $SizeMB MB"
Write-Host "Version     : v$GradleVersion (versionCode $VersionCode)"
Write-Host "Keystore    : $KeystorePath"
Write-Host "Credentials : $KeystoreProps"
