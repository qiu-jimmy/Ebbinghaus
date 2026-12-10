param(
    [Parameter(Mandatory)] [string] $File,
    [uri] $McpUrl = 'http://127.0.0.1:8090/mcp'
)

$ErrorActionPreference = 'Stop'
$source = Get-Item -LiteralPath $File
if ($source.PSIsContainer) { throw 'Select a batch import file.' }

$localMcp = $McpUrl.Scheme -eq 'http' -and $McpUrl.IsLoopback -and $McpUrl.Port -eq 8090
if (-not $localMcp -and $McpUrl.Scheme -ne 'https') { throw 'Use HTTPS for a remote MCP endpoint.' }
if ($env:EBH_MCP_TOKEN) {
    $authorization = 'Bearer ' + $env:EBH_MCP_TOKEN
} elseif ($localMcp) {
    $helper = Join-Path $env:USERPROFILE '.codex/ebbinghaus-mcp-headers.ps1'
    $authorization = (& $helper | ConvertFrom-Json).Authorization
} else {
    throw 'Set EBH_MCP_TOKEN for the remote server.'
}
if (-not $authorization) { throw 'No MCP authorization was found.' }

$handler = [System.Net.Http.HttpClientHandler]::new()
$handler.AllowAutoRedirect = $false
$client = [System.Net.Http.HttpClient]::new($handler)
$client.Timeout = [System.Threading.Timeout]::InfiniteTimeSpan
$client.DefaultRequestHeaders.Add('Authorization', $authorization)
$form = [System.Net.Http.MultipartFormDataContent]::new()
try {
    $stream = [System.IO.File]::OpenRead($source.FullName)
    $part = [System.Net.Http.StreamContent]::new($stream)
    $form.Add($part, 'file', $source.Name)
    $uploadUrl = $McpUrl.AbsoluteUri.TrimEnd('/') + '/import-file'
    $response = $client.PostAsync($uploadUrl, $form).GetAwaiter().GetResult()
    try {
        $payload = $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        if (-not $response.IsSuccessStatusCode) {
            $problem = $payload | ConvertFrom-Json -ErrorAction SilentlyContinue
            $detail = $problem.message
            throw "File upload failed (HTTP $([int]$response.StatusCode)). $detail"
        }
        $receipt = $payload | ConvertFrom-Json
    } finally { $response.Dispose() }

    $body = @{ jsonrpc = '2.0'; id = 1; method = 'tools/call'; params = @{
        name = 'preview_batch_import'; arguments = @{ uploadId = $receipt.uploadId }
    } } | ConvertTo-Json -Depth 5 -Compress
    $result = Invoke-RestMethod -Uri $McpUrl -Headers @{ Authorization = $authorization } -Method Post `
        -ContentType 'application/json' -Body $body -MaximumRedirection 0
    if ($result.error -or $result.result.isError) {
        throw ($result.error.message ?? $result.result.content[0].text)
    }
    $result.result.structuredContent
} finally {
    $form.Dispose()
    $client.Dispose()
}
