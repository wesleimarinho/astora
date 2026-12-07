param(
    [int]$Port = 4173,
    [string]$Root = $PSScriptRoot
)

$ErrorActionPreference = 'Stop'
# System.Net.HttpListener is built into System.dll in Windows PowerShell 5.1

$listener = New-Object System.Net.HttpListener
$prefix = "http://127.0.0.1:$Port/"
$listener.Prefixes.Add($prefix)
$listener.Start()

Write-Host "Servidor Astora rodando em $prefix (raiz: $Root)"
Write-Host "Pressione Ctrl+C para encerrar."

$mimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.mjs'  = 'application/javascript; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.png'  = 'image/png'
    '.svg'  = 'image/svg+xml'
    '.ico'  = 'image/x-icon'
}

$spritesDir = Join-Path $Root 'sprites'
if (-not (Test-Path $spritesDir)) {
    New-Item -ItemType Directory -Force -Path $spritesDir | Out-Null
}

try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $req = $context.Request
        $res = $context.Response
        $res.Headers.Add('Cache-Control', 'no-store')

        $path = $req.Url.AbsolutePath

        if ($req.HttpMethod -eq 'GET' -and $path -eq '/api/health') {
            $bytes = [System.Text.Encoding]::UTF8.GetBytes('{"ok":true}')
            $res.ContentType = 'application/json'
            $res.OutputStream.Write($bytes, 0, $bytes.Length)
            $res.Close()
            continue
        }

        if ($req.HttpMethod -eq 'POST' -and $path -eq '/api/save-sprite') {
            $name = $req.QueryString['name']
            if ([string]::IsNullOrWhiteSpace($name) -or $name -notmatch '^[a-zA-Z0-9_\-]+\.(png|json)$') {
                $res.StatusCode = 400
                $res.Close()
                continue
            }

            $reader = New-Object System.IO.StreamReader($req.InputStream)
            $body = $reader.ReadToEnd()
            $reader.Close()

            $outPath = Join-Path $spritesDir $name
            if ($name.EndsWith('.json')) {
                [System.IO.File]::WriteAllText($outPath, $body, [System.Text.Encoding]::UTF8)
            } else {
                $base64 = $body -replace '^data:image/png;base64,', ''
                $pngBytes = [Convert]::FromBase64String($base64)
                [System.IO.File]::WriteAllBytes($outPath, $pngBytes)
            }

            $ok = [System.Text.Encoding]::UTF8.GetBytes("{`"saved`":`"$name`"}")
            $res.ContentType = 'application/json'
            $res.OutputStream.Write($ok, 0, $ok.Length)
            $res.Close()
            continue
        }

        if ($path -eq '/') { $path = '/index.html' }
        $rel = $path.TrimStart('/') -replace '/', '\'
        $fullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $rel))
        $rootFull = [System.IO.Path]::GetFullPath($Root)

        if (-not $fullPath.StartsWith($rootFull) -or -not (Test-Path $fullPath -PathType Leaf)) {
            $res.StatusCode = 404
            $notFound = [System.Text.Encoding]::UTF8.GetBytes('Not Found')
            $res.OutputStream.Write($notFound, 0, $notFound.Length)
            $res.Close()
            continue
        }

        $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
        $res.ContentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
        $fileBytes = [System.IO.File]::ReadAllBytes($fullPath)
        $res.ContentLength64 = $fileBytes.Length
        $res.OutputStream.Write($fileBytes, 0, $fileBytes.Length)
        $res.Close()
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
