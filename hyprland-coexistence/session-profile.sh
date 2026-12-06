#!/usr/bin/env bash
# Applique les réglages GTK propres à chaque session.
# GNOME et Hyprland partagent les mêmes gsettings : sans ce script,
# le look macOS de GNOME déborderait sur Hyprland (et inversement).
#   gnome     -> lancé par ~/.config/autostart/session-profile-gnome.desktop
#   hyprland  -> lancé par exec-once dans ~/.config/hypr/UserConfigs/Startup_Apps.conf

I=org.gnome.desktop.interface
W=org.gnome.desktop.wm.preferences

# Les applis GTK3 et GTK4 lisent ~/.config/gtk-{3,4}.0/gtk.css, partagés aussi.
# Sous GNOME, ceux de Hyprland (couleurs générées, style Thunar) sont mis de côté
# (gtk.css.hyprland) et remplacés ; Hyprland les récupère à son démarrage.
MARK='/* session-profile: macOS (GNOME) */'
css_gnome() {  # $1 = fichier, $2 = contenu après le marqueur
  if ! head -1 "$1" 2>/dev/null | grep -qF "$MARK"; then
    [ -e "$1" ] && mv "$1" "$1.hyprland"
    printf '%s\n%s' "$MARK" "$2" > "$1"
  fi
}
css_hyprland() {
  if head -1 "$1" 2>/dev/null | grep -qF "$MARK"; then
    if [ -e "$1.hyprland" ]; then mv "$1.hyprland" "$1"; else rm "$1"; fi
  fi
}

# Thème macOS de Firefox (snap) : le lien chrome -> firefox-themes n'existe que sous GNOME.
FF=~/snap/firefox/common/.mozilla/firefox
ff_chrome() {
  for p in "$FF"/*default*/; do
    if [ "$1" = on ]; then [ -e "$p/chrome" ] || ln -s "$FF/firefox-themes" "$p/chrome"
    elif [ "$(readlink "$p/chrome")" = "$FF/firefox-themes" ]; then rm "$p/chrome"; fi
  done
}

# VS Code dessine ses propres boutons ; sous GNOME on prend la barre native (feux macOS).
VSC=~/.config/Code/User/settings.json
VSC_HYPR='    "window.menuBarVisibility": "compact",'
VSC_GNOME='    "window.titleBarStyle": "native", "window.menuBarVisibility": "toggle", // session-profile gnome'

case "$1" in
  gnome)
    gsettings set $I gtk-theme 'MacTahoe-Dark'
    gsettings set $I icon-theme 'MacTahoe-dark'
    gsettings set $I cursor-theme 'WhiteSur-cursors'
    gsettings set $I font-name 'Inter 10'
    gsettings set $W button-layout 'close,minimize,maximize:'
    css_gnome ~/.config/gtk-3.0/gtk.css ''
    css_gnome ~/.config/gtk-4.0/gtk.css "@import url(\"file://$HOME/.themes/MacTahoe-Dark/gtk-4.0/gtk.css\");
"
    ff_chrome on
    [ -f $VSC ] && sed -i "s|^$VSC_HYPR\$|$VSC_GNOME|" $VSC
    ;;
  hyprland)
    # Valeurs d'avant le look macOS (sauvegarde ~/Backups/gnome/dconf-avant-macos-*.ini)
    gsettings set $I gtk-theme 'adw-gtk3-dark'
    gsettings set $I icon-theme 'Papirus-Dark'
    gsettings set $I cursor-theme 'default'
    gsettings set $I font-name 'Ubuntu Sans 11'
    gsettings reset $W button-layout
    css_hyprland ~/.config/gtk-3.0/gtk.css
    css_hyprland ~/.config/gtk-4.0/gtk.css
    ff_chrome off
    [ -f $VSC ] && sed -i "s|^$VSC_GNOME\$|$VSC_HYPR|" $VSC
    ;;
  *)
    echo "usage: $0 gnome|hyprland" >&2
    exit 1
    ;;
esac
