@echo off
setlocal
:: ═══════════════════════════════════════════════════════════════
::  RDS Project Hub - one-file certificate installer
::  Double-click this file. It removes the "Not secure" warning for
::  https://192.168.0.159:8443 in Chrome and Edge. Run it once per PC.
::  Works with or without Administrator rights.
:: ═══════════════════════════════════════════════════════════════
echo.
echo  RDS Project Hub - installing the office security certificate...
echo.
set "CRT=%TEMP%\RDS-Local-CA.crt"
if exist "%CRT%" del /f /q "%CRT%"
(echo -----BEGIN CERTIFICATE-----)>>"%CRT%"
(echo MIIFfzCCA2egAwIBAgIUbaad37uS3I8OkRS1mGS95lwPQokwDQYJKoZIhvcNAQEL)>>"%CRT%"
(echo BQAwTzELMAkGA1UEBhMCSU4xEjAQBgNVBAgMCVRlbGFuZ2FuYTEVMBMGA1UECgwM)>>"%CRT%"
(echo UkRTIFByb2plY3RzMRUwEwYDVQQDDAxSRFMgTG9jYWwgQ0EwHhcNMjYwNzEwMDc0)>>"%CRT%"
(echo NDAzWhcNMzYwNzA3MDc0NDAzWjBPMQswCQYDVQQGEwJJTjESMBAGA1UECAwJVGVs)>>"%CRT%"
(echo YW5nYW5hMRUwEwYDVQQKDAxSRFMgUHJvamVjdHMxFTATBgNVBAMMDFJEUyBMb2Nh)>>"%CRT%"
(echo bCBDQTCCAiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAMC7E+J0N3HZqx8U)>>"%CRT%"
(echo 3+bgP1r5Qn8kfoGAkEySne2dQUkC875RCqONL9qfjSWCrCAry8ObctDTQ04f9Pai)>>"%CRT%"
(echo 2YbLDNXiAVlQ9MQwq7V+f0hyQwlBzIiswlgYjZMZEmtxJ+IMmu+ogSIt4XC+V6JB)>>"%CRT%"
(echo vK2N0SjLsGceJ4+7iV/NhoZJhGhT/fKgw4fNUPGTAo9PtcJzrnCi/XJXTZtXUUIs)>>"%CRT%"
(echo vl7h+r6w61m1dhv5laEUfEG9LpIKqueLejNdKvmJrPgIqwWNRkyqNvW0jCHIEmv1)>>"%CRT%"
(echo aTk7a1U7KQw7NKylYKBU82koWa96HxLVMKJBqp7lP8I1KeVYQ5wISZfPNSVRiUaD)>>"%CRT%"
(echo Jgikyt/p0GgMb7P4ahPbZ8LZhQX+0Gj8TVW8NNO0C64K41w1TaYR9N87lK8EE4xO)>>"%CRT%"
(echo 3yRs739YJHdmcgh4xZ2qvllQ/avzaTkbP0tm0PTFaQes/Z1v1AsCVzSmpmIHAOre)>>"%CRT%"
(echo G/ZL0mYTJsFSrjWdO2+HLL9PxpuwVvHqNPa3noKwBW5mT1iCpA6xYxV/CE1q8I3p)>>"%CRT%"
(echo ikPeBI3jSWuzgfQcWrRwKAvJRwGB2HexM5qPumNM8JtKqnd4VTQr1kK2VS2uA2ic)>>"%CRT%"
(echo LQYLi5ltSiDUjM3HyqD7cZOJ3MN4ZTBzZoJT8vaqMCuM2wftOpQKAG46wyYyn3N3)>>"%CRT%"
(echo 3TgFpZKExTnDh0pwyI6k4zl6R62/AgMBAAGjUzBRMB0GA1UdDgQWBBSAB5pXjoTD)>>"%CRT%"
(echo R/uASsRLGEdH57jKtDAfBgNVHSMEGDAWgBSAB5pXjoTDR/uASsRLGEdH57jKtDAP)>>"%CRT%"
(echo BgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3DQEBCwUAA4ICAQCVwHLXTknLyICWc5Sq)>>"%CRT%"
(echo aMdSixjbHH976FujnYWsFWuKL3ZPkzbdWJUpF1GBskcgW9A6nGLMOTfxuxHPd+iD)>>"%CRT%"
(echo WdSI/VcaFN7fQd4H+aya0BNO9MO+ZMt8XbhJPdJP4enHRuyN0xtbcDLSgBpzGTzA)>>"%CRT%"
(echo ETPbzQx2EqMr2YBsZFF/bmSBS/7IxZwdI8WVvClpjMjI8OHJ8+fadsoS9EEv+hkM)>>"%CRT%"
(echo AV31DAbFYc7IHieWkGSH3TrkNsPDuX4z+7XcahNIvGGuLvfPrDBYlQJ5KvNQjR30)>>"%CRT%"
(echo v6LY+deyG8ZUAGPajWGPH1nu5wZmuVwY/v8Gtvm6CmzPn16YybpCPlO5xEVIaqVS)>>"%CRT%"
(echo RWTghhRSz6wIILTj6mgOtyYndCu7agCZsGDoqkOFj1304Wp2jB60YiYJxuQHQeI8)>>"%CRT%"
(echo q+G3Q6CJh+1mqwjVbr+ItooljMN6wxNvVWV8t/N5nTi64mMtyM7HsbMlzrpNrZBc)>>"%CRT%"
(echo wj8nKfgW7eEQ5LKmg3rS5jM6LoJnLnEqmqv6OcLH6hQOu0KMh3xP1wug7O23suGD)>>"%CRT%"
(echo GAXikmRG6w8uhOCT95BItutXRlOxslf6mZCgoBlIFY+O0a1x+vyqhg79mr8dz8Y4)>>"%CRT%"
(echo s9/2mPJb8GlGQjLFhNbvB2ily65IixsEEv6K1I3J+UGSSIZvr6NNRf4w45FXZC7N)>>"%CRT%"
(echo zTqqN2gerOUu7E4FIn5JFDvAvQ==)>>"%CRT%"
(echo -----END CERTIFICATE-----)>>"%CRT%"

NET SESSION >nul 2>&1
if %errorlevel% EQU 0 (
  echo  Installing for all users on this PC...
  certutil -addstore -f "Root" "%CRT%" >nul 2>&1
) else (
  echo  Installing for your Windows account...
  echo  A Windows security box will appear. Click YES.
  certutil -user -addstore -f "Root" "%CRT%" >nul 2>&1
)
set RESULT=%errorlevel%
del /f /q "%CRT%" >nul 2>&1
echo.
if %RESULT% EQU 0 (
  echo  ============================================
  echo   DONE. Close Chrome/Edge completely, open it
  echo   again and go to https://192.168.0.159:8443
  echo   The "Not secure" warning will be gone.
  echo  ============================================
) else (
  echo  Could not install the certificate. If you clicked NO,
  echo  run this file again and click YES. Otherwise tell Ramesh.
)
echo.
pause
