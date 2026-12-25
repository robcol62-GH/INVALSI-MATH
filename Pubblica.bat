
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
