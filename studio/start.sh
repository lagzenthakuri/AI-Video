#!/bin/sh
# Start the studio in the background, detached from this terminal (it keeps running if VS Code or the terminal closes).
#   sh studio/start.sh        start (or say where it already runs)
#   sh studio/start.sh stop   stop the studio (running video jobs keep going)
cd "$(dirname "$0")"
if [ "$1" = stop ]; then pkill -f "node server.mjs" && echo "studio stopped"; exit; fi
if curl -s -o /dev/null http://127.0.0.1:4777/api/projects; then echo "studio already running → http://127.0.0.1:4777"; else
  setsid nohup node server.mjs >> data/server.log 2>&1 < /dev/null &
  sleep 1; echo "studio started → http://127.0.0.1:4777   (log: studio/data/server.log)"; fi
(xdg-open http://127.0.0.1:4777 >/dev/null 2>&1 &)
