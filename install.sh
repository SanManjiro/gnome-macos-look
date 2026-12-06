#!/usr/bin/env bash
# Look macOS pour GNOME 50 (Ubuntu 26.04, Wayland), réglé pour un écran 1366x768.
# Usage : ./install.sh            (installe tout)
#         ./install.sh --firefox  (ajoute aussi le thème Firefox façon Safari)
set -euo pipefail

REPO="$(cd "$(dirname "$0")" && pwd)"
SRC="${SRC:-$HOME/src/macos-theme}"
EXT="$HOME/.local/share/gnome-shell/extensions"
WALL="$HOME/.local/share/backgrounds/macos"
step() { printf '\n==> %s\n' "$*"; }

step "1. Vérification des outils"
for c in git curl gsettings gnome-extensions glib-compile-schemas; do
  command -v "$c" >/dev/null || { echo "Manque : $c"; MISSING=1; }
done
fc-list | grep -qi "Inter" || echo "Police Inter absente : sudo apt install fonts-inter"
command -v sassc >/dev/null || echo "sassc absent (requis par MacTahoe) : sudo apt install sassc libglib2.0-dev-bin"
[ -z "${MISSING:-}" ] || exit 1

step "2. Sauvegarde de tous les réglages GNOME"
mkdir -p "$HOME/Backups/gnome"
BK="$HOME/Backups/gnome/dconf-avant-macos-$(date +%Y%m%d-%H%M).ini"
dconf dump / > "$BK" && echo "Sauvegarde : $BK  (restaurer : dconf load / < $BK)"

step "3. Thème MacTahoe, icônes MacTahoe, curseurs WhiteSur (vinceliuice)"
mkdir -p "$SRC"
for r in MacTahoe-gtk-theme MacTahoe-icon-theme WhiteSur-cursors; do
  [ -d "$SRC/$r" ] || git clone --depth 1 "https://github.com/vinceliuice/$r.git" "$SRC/$r"
done
(cd "$SRC/MacTahoe-gtk-theme" && ./install.sh -c dark -c light -o normal --shell -i apple -h smaller -sf)
(cd "$SRC/MacTahoe-icon-theme" && ./install.sh)
(cd "$SRC/WhiteSur-cursors" && ./install.sh)
[ "${1:-}" = --firefox ] && (cd "$SRC/MacTahoe-gtk-theme" && ./tweaks.sh -f)

step "4. Retouches du thème (barre fine, menus compacts)"
CSS="$HOME/.themes/MacTahoe-Dark/gnome-shell/gnome-shell.css"
grep -q "gnome-macos-look" "$CSS" || { echo "/* gnome-macos-look */"; cat "$REPO/theme/gnome-shell-tweaks.css"; } >> "$CSS"

step "5. Applications GTK4 (libadwaita) au style macOS"
GTK4="$HOME/.config/gtk-4.0/gtk.css"
mkdir -p "$(dirname "$GTK4")"
[ -e "$GTK4" ] && ! grep -q MacTahoe "$GTK4" && mv "$GTK4" "$GTK4.avant-macos"
printf '@import url("file://%s/.themes/MacTahoe-Dark/gtk-4.0/gtk.css");\n' "$HOME" > "$GTK4"

step "6. Fonds d'écran"
mkdir -p "$WALL"
W=https://raw.githubusercontent.com/vinceliuice/WhiteSur-wallpapers/main
for f in 1080p/Monterey-light.jpg 1080p/Monterey-dark.jpg 1080p/WhiteSur-light.jpg 1080p/WhiteSur-dark.jpg \
         4k/Sonoma-light.jpg 4k/Sonoma-dark.jpg 4k/Ventura-light.jpg 4k/Ventura-dark.jpg; do
  [ -f "$WALL/$(basename "$f")" ] || curl -sfL -o "$WALL/$(basename "$f")" "$W/$f"
done
[ -f "$WALL/Sequoia.jpg" ] || curl -sfL -A "gnome-macos-look" -o "$WALL/Sequoia.jpg" \
  "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3f/Yosemite_National_Park_%28CA%2C_USA%29%2C_Mariposa_Grove_of_Giant_Sequoias_--_2022_--_2724.jpg/1920px-Yosemite_National_Park_%28CA%2C_USA%29%2C_Mariposa_Grove_of_Giant_Sequoias_--_2022_--_2724.jpg"
mkdir -p "$HOME/.local/share/gnome-background-properties"
{
  echo '<?xml version="1.0" encoding="UTF-8"?>'
  echo '<!DOCTYPE wallpapers SYSTEM "gnome-wp-list.dtd">'
  echo '<wallpapers>'
  echo "  <wallpaper><name>Séquoias</name><filename>$WALL/Sequoia.jpg</filename><options>zoom</options></wallpaper>"
  for n in Sonoma Ventura Monterey WhiteSur; do
    echo "  <wallpaper><name>macOS $n</name><filename>$WALL/$n-light.jpg</filename><filename-dark>$WALL/$n-dark.jpg</filename-dark><options>zoom</options></wallpaper>"
  done
  echo '</wallpapers>'
} > "$HOME/.local/share/gnome-background-properties/macos-wallpapers.xml"

step "7. Extensions : macos-panel (barre du haut) et vibrance (saturation)"
mkdir -p "$EXT"
for e in macos-panel@keke-karmel vibrance@keke-karmel; do
  rm -rf "${EXT:?}/$e" && cp -r "$REPO/extensions/$e" "$EXT/"
done
glib-compile-schemas "$EXT/vibrance@keke-karmel/schemas"

step "8. Réglages GNOME"
I=org.gnome.desktop.interface
gsettings set $I gtk-theme 'MacTahoe-Dark'
gsettings set $I icon-theme 'MacTahoe-dark'
gsettings set $I cursor-theme 'WhiteSur-cursors'
gsettings set $I font-name 'Inter 10'
gsettings set $I color-scheme 'prefer-dark'
gsettings set $I show-battery-percentage false
gsettings set $I clock-show-weekday true
gsettings set org.gnome.desktop.wm.preferences button-layout 'close,minimize,maximize:'
gsettings set org.gnome.desktop.background picture-uri "file://$WALL/Sequoia.jpg"
gsettings set org.gnome.desktop.background picture-uri-dark "file://$WALL/Sequoia.jpg"
gsettings set org.gnome.desktop.background picture-options zoom

UT="$EXT/user-theme@gnome-shell-extensions.gcampax.github.com/schemas"
if [ -d "$UT" ]; then
  gsettings --schemadir "$UT" set org.gnome.shell.extensions.user-theme name 'MacTahoe-Dark'
else
  gsettings set org.gnome.shell.extensions.user-theme name 'MacTahoe-Dark' 2>/dev/null \
    || echo "Installe l'extension « User Themes » (paquet gnome-shell-extensions), puis relance ce script."
fi

# Dock Ubuntu (dash-to-dock) : en bas, flottant, sombre, grandit avec les apps
D=org.gnome.shell.extensions.dash-to-dock
gsettings set $D dock-position 'BOTTOM'
gsettings set $D extend-height false
gsettings set $D dock-fixed false
gsettings set $D autohide true
gsettings set $D intellihide true
gsettings set $D dash-max-icon-size 36
gsettings set $D icon-size-fixed false
gsettings set $D height-fraction 0.9
gsettings set $D show-apps-at-top true
gsettings set $D show-mounts false
gsettings set $D show-trash true
gsettings set $D click-action 'minimize-or-previews'
gsettings set $D transparency-mode 'FIXED'
gsettings set $D background-opacity 0.55
gsettings set $D custom-background-color true
gsettings set $D background-color '#1c1c1e'

step "Terminé"
cat <<EOF
1. Déconnecte-toi, puis reconnecte-toi (GNOME charge les nouvelles extensions à la connexion).
2. Active les extensions :
     gnome-extensions enable user-theme@gnome-shell-extensions.gcampax.github.com
     gnome-extensions enable macos-panel@keke-karmel
     gnome-extensions enable vibrance@keke-karmel
3. Saturation : gnome-extensions prefs vibrance@keke-karmel (0 = gris, 1 = normal, 2.2 par défaut).
Retour arrière : dconf load / < $BK
EOF
