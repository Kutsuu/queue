@echo off
setlocal
cd /d "%~dp0"
title CueDeck - Firebase Rules

echo ========================================
echo   CueDeck - Firestore rules deployment
echo ========================================
echo.

set "FIREBASE_CMD=%APPDATA%\npm\firebase.cmd"
if not exist "%FIREBASE_CMD%" set "FIREBASE_CMD=firebase.cmd"

echo Step 1 of 2: Sign in to Firebase in the browser.
echo.
call "%FIREBASE_CMD%" login --reauth
if errorlevel 1 goto login_failed

echo.
echo Step 2 of 2: Deploy Firestore rules to queue-8d556.
echo.
call "%FIREBASE_CMD%" deploy --only firestore:rules --project queue-8d556
if errorlevel 1 goto deploy_failed

echo.
echo Done. Firestore rules were deployed successfully.
goto finish

:login_failed
echo.
echo Firebase sign-in did not finish. Check the message above and run this file again.
goto finish

:deploy_failed
echo.
echo Rules were not deployed. Check the message above; you can run this file again.

:finish
echo.
pause
endlocal
