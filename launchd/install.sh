#!/bin/sh
# Run tiny-pal in the background on macOS: it starts at login and starts again if it stops.
#   sh launchd/install.sh          install (or reinstall after moving the folder)
#   sh launchd/install.sh remove   stop it and take it out of login
set -e
LABEL=com.tiny-pal.server
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
DOMAIN="gui/$(id -u)"
DIR=$(cd "$(dirname "$0")/.." && pwd)
LOG="$HOME/Library/Logs/tiny-pal.log"

[ "$(uname)" = Darwin ] || { echo "launchd is macOS only"; exit 1; }

if [ "$1" = remove ]; then
  launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
  rm -f "$PLIST"
  echo "tiny-pal no longer runs in the background. Start it by hand with: python3 server.py"
  exit 0
fi

PYTHON=$(command -v python3) || { echo "python3 not found"; exit 1; }
case "$DIR" in
  "$HOME/Documents"*|"$HOME/Desktop"*|"$HOME/Downloads"*|"$HOME/Library/Mobile Documents"*)
    echo "Note: tiny-pal is in $DIR"
    echo "macOS may stop a background program from reading Documents, Desktop, Downloads or iCloud."
    echo "If the page does not open, look in $LOG, or move the folder (for example to ~/tiny-pal) and run this again." ;;
esac
if lsof -nP -iTCP:8743 -sTCP:LISTEN >/dev/null 2>&1 && ! launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1; then
  echo "Port 8743 is in use, probably by python3 server.py in a terminal. Stop it with Ctrl+C, then run this again."
  exit 1
fi

mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
sed -e "s#__PYTHON__#$PYTHON#g" -e "s#__DIR__#$DIR#g" -e "s#__LOG__#$LOG#g" "$DIR/launchd/$LABEL.plist" > "$PLIST"
plutil -lint "$PLIST" >/dev/null
launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
launchctl bootstrap "$DOMAIN" "$PLIST"
sleep 2
if curl -s -o /dev/null http://127.0.0.1:8743/; then
  echo "tiny-pal runs in the background: http://pal.localhost:8743"
else
  echo "Installed, but the server did not answer yet. See $LOG"
fi
echo "Restart after a manual update: launchctl kickstart -k $DOMAIN/$LABEL"
echo "Remove: sh launchd/install.sh remove"
