$ErrorActionPreference = "Continue"

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host " Option Tamil Trader - Module-by-Module Audit" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

$failed = 0

function Check-Module {
  param(
    [string]$Name,
    [scriptblock]$Action
  )
  Write-Host "`n[$Name]" -ForegroundColor Yellow
  & $Action
  if ($LASTEXITCODE -ne 0 -and $null -ne $LASTEXITCODE) {
    Write-Host "  [FAIL] $Name" -ForegroundColor Red
    $script:failed++
  } else {
    Write-Host "  [PASS] $Name" -ForegroundColor Green
  }
}

# Module 1: Auth, Roles & Routing
Check-Module "Module 1: Auth & Access Control" {
  npx vitest run src/test/authAndReset.test.ts
}

# Module 2: Student Learning & Video Embed
Check-Module "Module 2: Student Learning & VideoEmbed" {
  npx vitest run src/test/videoEmbed.test.ts src/test/homePosts.test.ts
}

# Module 3: Payments, Refunds & Support
Check-Module "Module 3: Payments, Refunds & Support" {
  $requiredFiles = @(
    "src\components\CheckoutModal.tsx",
    "src\lib\razorpay.ts",
    "src\pages\Fees.tsx",
    "src\pages\SupportRequests.tsx",
    "api\razorpay-verify.ts",
    "api\razorpay-refund.ts"
  )
  foreach ($f in $requiredFiles) {
    if (-not (Test-Path $f)) {
      Write-Host "  Missing file: $f" -ForegroundColor Red
      exit 1
    }
  }
  Write-Host "  All payment & refund module files present."
}

# Module 4: Admin Portal & Manual Access
Check-Module "Module 4: Admin Portal & Manual Access" {
  npx vitest run src/test/manualAccess.test.ts
}

# Module 5: Security, SEO, Database & TypeScript Build
Check-Module "Module 5: Security, SEO, Database & Lint/Build" {
  $secFiles = @(
    "src\lib\secureStorage.ts",
    "src\lib\securityGuard.ts",
    "src\lib\errorMonitoring.ts",
    "src\components\AppOnlyGate.tsx",
    "public\robots.txt",
    "vercel.json",
    "supabase\full_schema_export.sql",
    "supabase\migrations\20261202_support_requests.sql",
    "supabase\migrations\20261202_performance_indexes.sql"
  )
  foreach ($f in $secFiles) {
    if (-not (Test-Path $f)) {
      Write-Host "  Missing file: $f" -ForegroundColor Red
      exit 1
    }
  }
  npm run lint
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  npm run build
}

# Module 6: Android Capacitor Config
Check-Module "Module 6: Android Capacitor & Manifest" {
  $androidFiles = @(
    "capacitor.config.ts",
    "android\app\build.gradle",
    "android\app\src\main\AndroidManifest.xml",
    "android\app\src\main\java\com\optiontamiltraider\app\MainActivity.java"
  )
  foreach ($f in $androidFiles) {
    if (-not (Test-Path $f)) {
      Write-Host "  Missing file: $f" -ForegroundColor Red
      exit 1
    }
  }
  Write-Host "  All Android module files present."
}

Write-Host "`n==================================================" -ForegroundColor Cyan
if ($failed -eq 0) {
  Write-Host " ALL MODULES PASSED AUDIT" -ForegroundColor Green
  exit 0
} else {
  Write-Host " AUDIT COMPLETED WITH $failed FAILURE(S)" -ForegroundColor Red
  exit 1
}
