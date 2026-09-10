$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$excel.ScreenUpdating = $false

$target = Get-ChildItem "D:\abyan_dev\*.xlsx" | Where-Object { $_.Name -ne 'abyan_data.xlsx' } | Select-Object -First 1
Write-Output ("Reading: " + $target.FullName)
$wb = $excel.Workbooks.Open($target.FullName)
$s = $wb.Sheets.Item(1)
$data = $s.UsedRange.Value2
$rc = $data.GetLength(0)

$rows = @()
$current = ''
for ($r = 1; $r -le $rc; $r++) {
  $c1 = [string]$data[$r, 1]
  $c2 = [string]$data[$r, 2]
  if ($c1 -and $c1 -ne 'None') { $current = $c1 }
  if ($c2 -and $c2 -ne 'None') {
    $rows += [PSCustomObject]@{ primary = $current; sub = ($c2 -replace '\s+', ' ').Trim() }
  }
}

$wb.Close($false)
$excel.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($excel) | Out-Null

$json = $rows | ConvertTo-Json -Depth 3 -Compress
Set-Content -Path "D:\abyan_dev\abyan-portal\src\data\raw-pillars.json" -Value $json -Encoding UTF8

$epoch = [datetime]'1970-01-01'
$src = [PSCustomObject]@{
  path = $target.FullName
  size = $target.Length
  mtimeMs = [long]($target.LastWriteTimeUtc - $epoch).TotalMilliseconds
}
Set-Content -Path "D:\abyan_dev\abyan-portal\src\data\raw-pillars.source.json" -Value ($src | ConvertTo-Json -Compress) -Encoding UTF8
Write-Output ("Dumped rows: " + $rows.Count)
