# gnome-macos-look

Un bureau GNOME 50 qui ressemble à macOS (Tahoe), réglé pour un **petit écran 1366x768**.
Testé sur Ubuntu 26.04, session « Ubuntu » sous Wayland.

![Bureau](screenshots/bureau.jpg)

| Menu Pomme | Réglages rapides | Fichiers |
|---|---|---|
| ![Menu Pomme](screenshots/menu-pomme.jpg) | ![Réglages rapides](screenshots/reglages.jpg) | ![Fichiers](screenshots/fenetres.jpg) |

## Ce que tu obtiens

- **Thème MacTahoe** (fenêtres, panneau, menus) avec les boutons rouge, jaune et vert à gauche.
- **Barre du haut façon macOS** (extension `macos-panel`) :
  - logo Pomme avec son menu (À propos, Réglages Système, Forcer à quitter, Suspendre, Redémarrer, Éteindre, Verrouiller, Fermer la session) ;
  - nom de l'application active en gras ;
  - cercles cliquables pour changer de bureau ;
  - batterie et Wi-Fi redessinés au style macOS ;
  - icône Centre de contrôle ;
  - horloge dans le coin, au format `Dim. 06/12 09:44`.
- **Dock flottant et sombre** (Ubuntu Dock) qui s'allonge avec les apps, puis réduit les icônes.
- **Icônes MacTahoe**, **curseurs WhiteSur**, police **Inter**.
- **Fonds d'écran** Sonoma, Ventura, Monterey, Big Sur (clair et sombre) et des séquoias.
- **Saturation des couleurs** (extension `vibrance`), réglable de 0 à 4.
- Option : **Firefox façon Safari**.

## Installation

1. Installe les paquets :
   ```bash
   sudo apt install git curl sassc libglib2.0-dev-bin fonts-inter gnome-shell-extensions
   ```
2. Clone ce dépôt et lance le script :
   ```bash
   git clone https://github.com/SanManjiro/gnome-macos-look.git
   cd gnome-macos-look
   ./install.sh            # ou ./install.sh --firefox
   ```
3. Déconnecte-toi, puis reconnecte-toi.
4. Active les extensions :
   ```bash
   gnome-extensions enable user-theme@gnome-shell-extensions.gcampax.github.com
   gnome-extensions enable macos-panel@keke-karmel
   gnome-extensions enable vibrance@keke-karmel
   ```

Le script sauvegarde d'abord tous tes réglages GNOME dans `~/Backups/gnome/`.

## Retour arrière

```bash
gnome-extensions disable macos-panel@keke-karmel
gnome-extensions disable vibrance@keke-karmel
dconf load / < ~/Backups/gnome/dconf-avant-macos-<date>.ini
```

## Écran plus grand que 1366x768

Les tailles sont dans `theme/gnome-shell-tweaks.css` (hauteur de la barre : 24 px) et
dans `install.sh` (`dash-max-icon-size 36` pour le dock). Augmente-les si besoin.

## Avec une autre session (Hyprland, etc.)

GNOME et les autres sessions partagent les mêmes réglages (gsettings, `~/.config/gtk-3.0`,
`~/.config/gtk-4.0`). Le dossier `hyprland-coexistence/` contient `session-profile.sh`, qui
applique le look macOS sous GNOME seulement et remet tes réglages dans l'autre session.
Adapte les valeurs de la partie `hyprland)` à ta configuration.

## Limites

- Les menus propres à chaque application (Fichier, Édition…) ne peuvent pas aller dans la
  barre du haut : les apps GTK4 et Electron ne les exportent pas sous Wayland.
- Les apps qui dessinent leurs propres boutons (Brave en snap, Claude, apps Electron)
  ne prennent pas les boutons macOS. Pour VS Code : `"window.titleBarStyle": "native"`.
- Les extensions visent GNOME 50. Pour une autre version, change `shell-version` dans
  `metadata.json`, sans garantie.

## Captures d'écran

`tools/capture.sh` refait les captures du README. Une notification dit quoi ouvrir avant
chaque capture.

## Crédits

- [MacTahoe GTK theme](https://github.com/vinceliuice/MacTahoe-gtk-theme),
  [MacTahoe icons](https://github.com/vinceliuice/MacTahoe-icon-theme),
  [WhiteSur cursors](https://github.com/vinceliuice/WhiteSur-cursors) (GPL-3.0),
  [WhiteSur wallpapers](https://github.com/vinceliuice/WhiteSur-wallpapers) (MIT), par vinceliuice.
- Photo des séquoias : *Yosemite National Park, Mariposa Grove of Giant Sequoias — 2022 — 2724*,
  [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Yosemite_National_Park_(CA,_USA),_Mariposa_Grove_of_Giant_Sequoias_--_2022_--_2724.jpg),
  CC BY-SA 4.0.
- Ces fichiers ne sont pas copiés dans ce dépôt : `install.sh` les télécharge à la source.
- macOS est une marque d'Apple. Ce projet n'a aucun lien avec Apple.

## Licence

Code de ce dépôt (extensions, scripts, CSS) : MIT, voir `LICENSE`.
