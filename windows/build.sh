#!/bin/sh
# Builds ../Sealesii.exe on Linux. Needs gcc-mingw-w64-x86-64.
set -e
cd "$(dirname "$0")"
x86_64-w64-mingw32-windres app.rc -O coff -o app.res
x86_64-w64-mingw32-gcc -Os -s -Wall -municode -mwindows -Wl,--no-insert-timestamp app.c app.res -o ../Sealesii.exe -lshell32
rm app.res
