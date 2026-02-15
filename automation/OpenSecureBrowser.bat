@echo off
set CHROME_PATH=""

:: Check 64-bit Program Files
if exist "C:\Program Files\Google\Chrome\Application\chrome.exe" (
    set CHROME_PATH="C:\Program Files\Google\Chrome\Application\chrome.exe"
) else (
    :: Check 32-bit Program Files (x86)
    if exist "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe" (
        set CHROME_PATH="C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
    ) else (
        :: Check Local AppData (User Installation)
        if exist "%USERPROFILE%\AppData\Local\Google\Chrome\Application\chrome.exe" (
            set CHROME_PATH="%USERPROFILE%\AppData\Local\Google\Chrome\Application\chrome.exe"
        )
    )
)

if %CHROME_PATH%=="" (
    echo ❌ ERROR: Chrome not found in standard locations!
    echo Please edit this file and set CHROME_PATH manually.
    pause
    exit
)

echo ✅ Found Chrome at: %CHROME_PATH%
echo 🚀 Launching Secure Browser on Port 9222...
echo ⚠️  IMPORTANT: Keep this black window OPEN while the bot is running.
echo.

%CHROME_PATH% --remote-debugging-port=9222 --user-data-dir="C:\ChromeAutomationProfile" --no-first-run --no-default-browser-check
