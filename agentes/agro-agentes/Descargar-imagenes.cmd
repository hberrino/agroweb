@echo off
cd /d "%~dp0"
python scripts\descargar_imagenes.py %*
if errorlevel 1 echo No se completo la descarga. Revisa los errores anteriores.
pause
