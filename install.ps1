param([Parameter(Mandatory=$true)][string]$PluginsDirectory)
$ErrorActionPreference = 'Stop'
$source = Split-Path -Parent $MyInvocation.MyCommand.Path
$destination = Join-Path $PluginsDirectory 'responses-bridge-plugin'
if (-not (Test-Path $PluginsDirectory)) { throw "插件目录不存在: $PluginsDirectory" }
if (Test-Path $destination) { throw "目标已存在，先备份/删除: $destination" }
Copy-Item -LiteralPath $source -Destination $destination -Recurse
Write-Host "已安装到 $destination；重启 SillyTavern 后检查 /api/plugins/responses-chat-bridge/health"
