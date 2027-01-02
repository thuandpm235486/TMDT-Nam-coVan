param([string]$DriveRemote, [switch]$VerifyRestore, [switch]$RestoreDrill, [switch]$InstallDaily)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location -LiteralPath $root
if ($DriveRemote -and $DriveRemote -notmatch '^[\w-]+:[\w/-]*$') { throw 'Expected an rclone remote such as gdrive:mct-backups' }
if ($InstallDaily) {
    $actionArgs = '-NoProfile -ExecutionPolicy RemoteSigned -File "' + $PSCommandPath + '" -VerifyRestore'
    if ($DriveRemote) { $actionArgs += ' -DriveRemote "' + $DriveRemote + '"' }
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $actionArgs -WorkingDirectory $root
    $trigger = New-ScheduledTaskTrigger -Daily -At 2am
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable
    Register-ScheduledTask -TaskName 'MCT-Covan-Backup' -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
    return
}
function Check([string]$step) { if ($LASTEXITCODE -ne 0) { throw "$step failed ($LASTEXITCODE)" } }
$id = [guid]::NewGuid().ToString('N')
$folder = Join-Path $root ('backups\' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + $id.Substring(0,8))
New-Item -ItemType Directory -Path $folder | Out-Null
$staging = 'mct_restore_' + $id
$tmp = '/tmp/mct-' + $id + '.dump'
# Use positional parameters so database names and paths are never parsed as shell code.
function InvokeDb([string]$command, [string[]]$values) {
    docker compose exec -T db sh -ec $command sh @values
    Check 'Postgres'
}
try {
    InvokeDb 'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f "$1"' @($tmp)
    docker compose cp "db:$tmp" (Join-Path $folder 'database.dump')
    Check 'Copy database archive'
    $files = @(git -c core.quotepath=false ls-files --cached --others --exclude-standard)
    Check 'List project sources'
    $files = $files | Where-Object { Test-Path -LiteralPath $_ -PathType Leaf }
    $files | tar.exe -czf (Join-Path $folder 'source.tar.gz') -T -
    Check 'Archive project sources'
    if ($VerifyRestore -or $RestoreDrill) {
        InvokeDb 'createdb -U "$POSTGRES_USER" "$1"' @($staging)
        try {
            docker compose cp (Join-Path $folder 'database.dump') "db:$tmp"
            Check 'Read archive from disk'
            InvokeDb 'pg_restore --exit-on-error -U "$POSTGRES_USER" -d "$1" "$2"' @($staging,$tmp)
            if ($RestoreDrill) {
                $before = 'SELECT count(*) FROM orders;' | docker compose exec -T db sh -ec 'psql -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1"' sh $staging
                Check 'Count staging orders'
                'TRUNCATE orders CASCADE;' | docker compose exec -T db sh -ec 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1"' sh $staging
                Check 'Clear isolated staging orders'
                InvokeDb 'pg_restore --clean --if-exists --exit-on-error -U "$POSTGRES_USER" -d "$1" "$2"' @($staging,$tmp)
                $after = 'SELECT count(*) FROM orders;' | docker compose exec -T db sh -ec 'psql -At -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1"' sh $staging
                Check 'Check staging order count'
                if ($before -ne $after) { throw 'Staging restore count mismatch' }
            }
            'SELECT count(*) AS restored_orders FROM orders;' | docker compose exec -T db sh -ec 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1"' sh $staging
            Check 'Read restored orders'
        } finally { InvokeDb 'dropdb -U "$POSTGRES_USER" "$1"' @($staging) }
    }
    if ($DriveRemote) {
        rclone copy $folder ($DriveRemote.TrimEnd('/') + '/' + (Split-Path $folder -Leaf))
        Check 'Upload backup'
    }
    Write-Output $folder
} finally { InvokeDb 'rm -f "$1"' @($tmp) }
