#!/bin/zsh
cd "$(dirname "$0")/.."
while true; do
  echo "$(date '+%Y-%m-%d %H:%M:%S') starting WhatsApp bot"
  node server/whatsapp-journey.js
  echo "$(date '+%Y-%m-%d %H:%M:%S') WhatsApp bot exited, restarting in 2s"
  sleep 2
done
