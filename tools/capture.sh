#!/usr/bin/env bash
# Prend les captures du README. Une notification dit quoi ouvrir avant chaque capture.
set -euo pipefail
OUT="$(cd "$(dirname "$0")/.." && pwd)/screenshots"; mkdir -p "$OUT"
shot() {  # $1 = nom du fichier, $2 = consigne
  id=$(notify-send -p -t 6000 "Capture « $1 » dans 8 s" "$2"); sleep 7
  # ferme la notification pour qu'elle ne soit pas sur la capture
  gdbus call --session --dest org.freedesktop.Notifications --object-path /org/freedesktop/Notifications \
    --method org.freedesktop.Notifications.CloseNotification "$id" >/dev/null; sleep 1
  f=$(python3 -I - <<'PY'
import gi
gi.require_version('Gio', '2.0')
from gi.repository import Gio, GLib
bus = Gio.bus_get_sync(Gio.BusType.SESSION); loop = GLib.MainLoop(); out = {}
tok = 'macoslook'; name = bus.get_unique_name()[1:].replace('.', '_')
path = f'/org/freedesktop/portal/desktop/request/{name}/{tok}'
def resp(c, s, p, i, sig, params):
    out['uri'] = params.unpack()[1].get('uri'); loop.quit()
bus.signal_subscribe('org.freedesktop.portal.Desktop', 'org.freedesktop.portal.Request', 'Response', path, None, 0, resp)
bus.call_sync('org.freedesktop.portal.Desktop', '/org/freedesktop/portal/desktop', 'org.freedesktop.portal.Screenshot',
    'Screenshot', GLib.Variant('(sa{sv})', ('', {'handle_token': GLib.Variant('s', tok), 'interactive': GLib.Variant('b', False)})),
    None, 0, -1, None)
GLib.timeout_add_seconds(10, loop.quit); loop.run()
print((out.get('uri') or '').replace('file://', ''))
PY
)
  [ -n "$f" ] && magick "$f" -strip -quality 82 "$OUT/$1.jpg" && rm "$f" && echo "OK $OUT/$1.jpg"
}
shot bureau      "Va sur un bureau vide (dernier cercle en haut à gauche) et fais apparaître le dock."
shot menu-pomme  "Clique sur la Pomme pour ouvrir son menu."
shot reglages    "Ferme le menu, puis appuie sur Super+S pour ouvrir les réglages rapides."
shot fenetres    "Ferme les réglages. Ouvre Fichiers dans un dossier sans données privées (ex. : Musique), et Firefox."
notify-send "Captures terminées" "$OUT"
