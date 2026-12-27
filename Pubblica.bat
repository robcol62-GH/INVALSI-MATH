@echo off
setlocal

 echo ========================================
 echo       PUBBLICAZIONE INVALSI MATH
 echo ========================================
 echo.

REM Cartella operativa del progetto
cd /d "C:\Sviluppo\Progetti\Invalsi_Math"
if errorlevel 1 goto errore_cartella

REM Verifica che la cartella sia un repository Git
 git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 goto errore_git

REM Verifica branch
for /f "delims=" %%B in ('git branch --show-current') do set BRANCH=%%B
if not "%BRANCH%"=="main" goto errore_branch

REM Verifica repository remoto
for /f "delims=" %%R in ('git remote get-url origin 2^>nul') do set REMOTO=%%R
if not "%REMOTO%"=="https://github.com/robcol62-GH/INVALSI-MATH.git" goto errore_remoto

echo [1/3] Aggiungo le modifiche...
git add .
if errorlevel 1 goto errore

echo.
echo [2/3] Controllo le modifiche...
git diff --cached --quiet
if not errorlevel 1 (
    echo Nessuna modifica da pubblicare.
    goto fine
)

echo.
git status --short
echo.
set /p CONFERMA=Vuoi creare il commit e pubblicare queste modifiche? (S/N):
if /I not "%CONFERMA%"=="S" goto annullato

git commit -m "Aggiornamento INVALSI MATH"
if errorlevel 1 goto errore

echo.
echo [3/3] Invio a GitHub...
git push origin main
if errorlevel 1 goto errore

echo.
echo ========================================
echo       PUBBLICAZIONE COMPLETATA
echo ========================================
echo Sito: https://robcol62-gh.github.io/INVALSI-MATH/
goto fine

:errore_cartella
echo ERRORE: cartella del progetto non trovata.
goto fine

:errore_git
echo ERRORE: questa cartella non e' un repository Git.
goto fine

:errore_branch
echo ERRORE: il branch corrente non e' main.
echo Branch rilevato: %BRANCH%
goto fine

:errore_remoto
echo ERRORE: il repository origin non corrisponde a INVALSI-MATH.
echo URL rilevato: %REMOTO%
goto fine

:errore
echo.
echo ERRORE DURANTE LA PUBBLICAZIONE.
echo Controlla il messaggio qui sopra.
goto fine

:annullato
echo.
echo Operazione annullata: nessun commit creato e nessun push eseguito.

:fine
echo.
pause
endlocal
