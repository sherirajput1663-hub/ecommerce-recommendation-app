$ErrorActionPreference = 'Stop'

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw 'Run this script from an Administrator PowerShell window.'
}

$pgBin = 'C:\Program Files\PostgreSQL\17\bin'
$psql = Join-Path $pgBin 'psql.exe'
$serviceName = 'postgresql-x64-17'
$hbaPath = 'C:\Program Files\PostgreSQL\17\data\pg_hba.conf'
$envPath = Join-Path $PSScriptRoot '.env'
$utf8 = New-Object System.Text.UTF8Encoding($false)

if (-not (Test-Path -LiteralPath $psql)) {
  throw 'PostgreSQL 17 psql.exe was not found.'
}
if (-not (Test-Path -LiteralPath $envPath)) {
  throw 'backend/.env was not found.'
}

function Set-HbaRule([string]$text, [string]$pattern, [string]$replacement) {
  $count = [regex]::Matches($text, $pattern).Count
  if ($count -ne 1) {
    throw "Expected one matching PostgreSQL authentication rule; found $count."
  }
  return [regex]::Replace($text, $pattern, $replacement, 1)
}

function Invoke-LocalPsql([string]$database, [string]$sql, [string]$username = 'postgres') {
  $result = @($sql | & $psql -X -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -U $username -d $database 2>&1)
  $exitCode = $LASTEXITCODE
  if ($exitCode -ne 0) {
    throw "PostgreSQL command failed (exit $exitCode): $($result -join ' ')"
  }
  return $result
}

$ipv4HostPattern = '(?m)^host\s+all\s+all\s+127\.0\.0\.1/32\s+(?:scram-sha-256|trust)\s*$'
$ipv6HostPattern = '(?m)^host\s+all\s+all\s+::1/128\s+(?:scram-sha-256|trust)\s*$'
$ipv4ReplicationPattern = '(?m)^host\s+replication\s+all\s+127\.0\.0\.1/32\s+(?:scram-sha-256|trust)\s*$'
$ipv6ReplicationPattern = '(?m)^host\s+replication\s+all\s+::1/128\s+(?:scram-sha-256|trust)\s*$'

$originalHba = [System.IO.File]::ReadAllText($hbaPath)
$secureHba = Set-HbaRule $originalHba $ipv4HostPattern 'host    all             all             127.0.0.1/32            scram-sha-256'
$secureHba = Set-HbaRule $secureHba $ipv6HostPattern 'host    all             all             ::1/128                 scram-sha-256'
$secureHba = Set-HbaRule $secureHba $ipv4ReplicationPattern 'host    replication     all             127.0.0.1/32            scram-sha-256'
$secureHba = Set-HbaRule $secureHba $ipv6ReplicationPattern 'host    replication     all             ::1/128                 scram-sha-256'
$temporaryHba = Set-HbaRule $secureHba $ipv4HostPattern 'host    all             all             127.0.0.1/32            trust'

$backupPath = $hbaPath + '.shopai-backup'
if (Test-Path -LiteralPath $backupPath) {
  $backupPath = $hbaPath + '.' + (Get-Date -Format 'yyyyMMddHHmmss') + '.shopai-backup'
}
Copy-Item -LiteralPath $hbaPath -Destination $backupPath

$roleName = 'shopai_app_' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
$randomBytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($randomBytes)
$appPassword = [Convert]::ToBase64String($randomBytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
$rng.Dispose()
$temporaryAuthInstalled = $false

try {
  [System.IO.File]::WriteAllText($hbaPath, $temporaryHba, $utf8)
  $temporaryAuthInstalled = $true
  Restart-Service -Name $serviceName -ErrorAction Stop

  $ready = $false
  for ($i = 0; $i -lt 20; $i++) {
    try {
      $null = Invoke-LocalPsql 'postgres' 'SELECT 1;'
      $ready = $true
      break
    } catch {
      Start-Sleep -Seconds 1
    }
  }
  if (-not $ready) {
    throw 'PostgreSQL did not become ready after restart.'
  }

  $null = Invoke-LocalPsql 'postgres' "CREATE ROLE $roleName WITH LOGIN PASSWORD '$appPassword';"
  $databaseExists = @(& $psql -X -q -A -t -h 127.0.0.1 -U postgres -d postgres -c "SELECT 1 FROM pg_database WHERE datname = 'shopai';" 2>&1)
  if ($LASTEXITCODE -ne 0) {
    throw "Could not check the PostgreSQL database list: $($databaseExists -join ' ')"
  }

  if (($databaseExists -join '').Trim() -eq '1') {
    $null = Invoke-LocalPsql 'postgres' "GRANT CONNECT, CREATE ON DATABASE shopai TO $roleName;"
  } else {
    $null = Invoke-LocalPsql 'postgres' "CREATE DATABASE shopai OWNER $roleName;"
  }

  $null = Invoke-LocalPsql 'shopai' "GRANT USAGE, CREATE ON SCHEMA public TO $roleName; GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO $roleName; GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO $roleName;"

  $env:SHOPAI_POSTGRES_URL = "postgresql+psycopg://${roleName}:${appPassword}@127.0.0.1:5432/shopai"
  Push-Location $PSScriptRoot
  try {
    & python -m app.migrate_sqlite_to_postgres
    if ($LASTEXITCODE -ne 0) {
      throw 'SQLite-to-PostgreSQL data migration failed.'
    }
  } finally {
    Pop-Location
    Remove-Item Env:\SHOPAI_POSTGRES_URL -ErrorAction SilentlyContinue
  }
} finally {
  if ($temporaryAuthInstalled) {
    [System.IO.File]::WriteAllText($hbaPath, $secureHba, $utf8)
    Restart-Service -Name $serviceName -ErrorAction Stop
    $temporaryAuthInstalled = $false
  }
}

$env:PGPASSWORD = $appPassword
try {
  $connectionCheck = @(& $psql -X -q -A -t -w -h 127.0.0.1 -U $roleName -d shopai -c 'SELECT current_database();' 2>&1)
  if ($LASTEXITCODE -ne 0 -or ($connectionCheck -join '').Trim() -ne 'shopai') {
    throw "PostgreSQL app-user connection check failed: $($connectionCheck -join ' ')"
  }
} finally {
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

$envText = [System.IO.File]::ReadAllText($envPath)
$urlPattern = '(?m)^DATABASE_URL=.*$'
if ([regex]::Matches($envText, $urlPattern).Count -ne 1) {
  throw 'Expected exactly one DATABASE_URL entry in backend/.env.'
}
$connectionString = 'DATABASE_URL=postgresql+psycopg://' + $roleName + ':' + $appPassword + '@localhost:5432/shopai'
$newEnvText = [regex]::Replace($envText, $urlPattern, $connectionString, 1)
[System.IO.File]::WriteAllText($envPath, $newEnvText, $utf8)

$appPassword = $null
$randomBytes = $null
Write-Output 'PostgreSQL is configured for ShopAI with a dedicated database role.'
Write-Output 'The existing shopai database was preserved if it already existed.'
Write-Output 'pg_hba.conf authentication is restored to scram-sha-256.'
Write-Output 'The generated database password is stored only in backend/.env.'
