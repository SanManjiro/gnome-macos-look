import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Util from 'resource:///org/gnome/shell/misc/util.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

// Disposition macOS : [batterie] [Wi-Fi] [Centre de contrôle] [Lun. 10/03 17:31]
// Batterie dessinée comme sur macOS (contour gris, embout, remplissage, éclair)
function batterySvg(p, charging) {
    const w = Math.max(2, 20.6 * p / 100).toFixed(2);
    const fill = p <= 20 && !charging ? '#ff453a' : '#fff';
    const bolt = 'M13.9 7.2 L8.1 15.1 H12.1 L11.1 20.8 L16.9 12.9 H12.9 Z';
    const cut = charging
        ? `<mask id="m"><rect width="28" height="28" fill="#fff"/><path d="${bolt}" fill="#000" stroke="#000" stroke-width="2.2" stroke-linejoin="round"/></mask>`
        : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">${cut}
<g${charging ? ' mask="url(#m)"' : ''}>
<rect x="0.6" y="7.6" width="24" height="12.8" rx="4" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.1"/>
<rect x="25.3" y="11.3" width="2" height="5.4" rx="1" fill="#fff" fill-opacity=".5"/>
<rect x="2.3" y="9.3" width="${w}" height="9.4" rx="2.5" fill="${fill}"/>
</g>${charging ? `<path d="${bolt}" fill="#fff" stroke-linejoin="round"/>` : ''}</svg>`;
}

// Wi-Fi dessiné comme sur macOS (éventail, arcs non captés en gris)
function wifiSvg(bars) {
    const cx = 14, cy = 21.5, a = 48 * Math.PI / 180, s = Math.sin(a), c = Math.cos(a);
    const arc = (r, on) => {
        const x1 = (cx - r * s).toFixed(2), x2 = (cx + r * s).toFixed(2), y = (cy - r * c).toFixed(2);
        return `<path d="M${x1} ${y} A${r} ${r} 0 0 1 ${x2} ${y}" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"${on ? '' : ' stroke-opacity=".3"'}/>`;
    };
    const r0 = 2.6, x1 = (cx - r0 * s).toFixed(2), x2 = (cx + r0 * s).toFixed(2), y0 = (cy - r0 * c).toFixed(2);
    const wedge = `<path d="M${cx} ${cy} L${x1} ${y0} A${r0} ${r0} 0 0 1 ${x2} ${y0} Z" fill="#fff" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">${wedge}${arc(6.6, bars >= 1)}${arc(10.6, bars >= 2)}${arc(14.6, bars >= 3)}</svg>`;
}

const WIFI_BARS = {excellent: 3, good: 3, ok: 2, weak: 1, none: 0};

// Menu Pomme : [libellé, action, raccourci]
const APPLE_MENU = [
    ['À propos de cet ordinateur', () => Util.spawn(['gnome-control-center', 'system'])],
    ['Réglages Système…', () => Util.spawn(['gnome-control-center'])],
    ['App Center', () => Util.spawn(['snap-store'])],
    null,
    ['Forcer à quitter…', () => Util.spawn(['resources'])],
    null,
    ['Suspendre l\'activité', () => Util.spawn(['systemctl', 'suspend'])],
    ['Redémarrer…', () => Util.spawn(['gnome-session-quit', '--reboot'])],
    ['Éteindre…', () => Util.spawn(['gnome-session-quit', '--power-off'])],
    null,
    ['Verrouiller l\'écran', () => Main.screenShield.lock(true), 'Super L'],
    ['Fermer la session…', () => Util.spawn(['gnome-session-quit', '--logout']), 'Ctrl Alt Suppr'],
];

const DAYS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];

export default class MacosPanel extends Extension {
    enable() {
        // Logo Pomme avec son menu, à la place du bouton Activités
        this._activities = Main.panel.statusArea.activities.container;
        this._activities.hide();
        this._apple = new PanelMenu.Button(0.0, 'Menu Pomme', false);
        this._apple.add_child(new St.Icon({
            gicon: Gio.FileIcon.new(Gio.File.new_for_path(`${GLib.get_home_dir()}/.themes/MacTahoe-Dark/gnome-shell/assets/activities.svg`)),
            icon_size: 16,
        }));
        for (const entry of APPLE_MENU) {
            if (!entry) {
                this._apple.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
                continue;
            }
            const [label, action, accel] = entry;
            const item = this._apple.menu.addAction(label, action);
            if (accel)
                item.add_child(new St.Label({text: accel, x_expand: true, x_align: 3, style: 'color: rgba(255,255,255,.45); padding-left: 24px;'}));
        }
        Main.panel.addToStatusArea('macos-apple', this._apple, 0, 'left');

        // Nom de l'application active, en gras, à côté du logo
        this._appName = new St.Label({text: '', y_align: 2, style: 'font-weight: bold; padding: 0 8px;'});
        Main.panel._leftBox.insert_child_at_index(this._appName, 1);
        this._tracker = Shell.WindowTracker.get_default();
        const syncApp = () => {
            this._appName.text = this._tracker.focus_app?.get_name() ?? 'Fichiers';
        };
        this._focusId = this._tracker.connect('notify::focus-app', syncApp);
        syncApp();

        // Cercles des bureaux à gauche : plein = bureau actif, clic = aller au bureau
        const wm = global.workspace_manager;
        this._ws = new St.BoxLayout({style: 'spacing: 2px;', y_align: 2});
        Main.panel._leftBox.add_child(this._ws); // après la Pomme et le nom de l'app
        const drawDots = () => {
            this._ws.destroy_all_children();
            const active = wm.get_active_workspace_index();
            for (let i = 0; i < wm.n_workspaces; i++) {
                const on = i === active;
                const dot = new St.Button({
                    style: 'padding: 5px 4px;',
                    child: new St.Widget({style: `width: 8px; height: 8px; border-radius: 99px; ${on
                        ? 'background-color: #fff;'
                        : 'background-color: rgba(255,255,255,.12); border: 1px solid rgba(255,255,255,.6);'}`}),
                });
                dot.connect('clicked', () => wm.get_workspace_by_index(i)?.activate(global.get_current_time()));
                this._ws.add_child(dot);
            }
        };
        this._wsIds = ['notify::n-workspaces', 'active-workspace-changed'].map(sig => wm.connect(sig, drawDots));
        drawDots();

        const qs = Main.panel.statusArea.quickSettings;
        const dateMenu = Main.panel.statusArea.dateMenu;

        // Batterie en premier
        qs._indicators.set_child_below_sibling(qs._system, null);

        // Batterie au dessin macOS, au pourcentage exact
        this._sys = qs._system;
        this._toggle = this._sys._systemItem.powerToggle;
        this._battIcon = this._sys._indicator;
        this._battIcon.set_style('icon-size: 22px; padding: 0 1px;');
        this._drawBattery = () => {
            const proxy = this._toggle._proxy;
            if (!proxy?.IsPresent)
                return;
            const charging = [1, 4, 5].includes(proxy.State); // en charge, pleine, branchée
            const svg = batterySvg(Math.round(proxy.Percentage), charging);
            this._mine = Gio.BytesIcon.new(new GLib.Bytes(new TextEncoder().encode(svg)));
            this._battIcon.gicon = this._mine;
        };
        // GNOME remet son icône à chaque changement : on repasse derrière
        this._battId = this._battIcon.connect('notify::gicon', () => {
            if (this._battIcon.gicon !== this._mine)
                this._drawBattery();
        });
        this._drawBattery();

        // Wi-Fi au dessin macOS ; les autres états (filaire, hors ligne…) gardent l'icône GNOME
        this._wifiIcon = qs._network?._primaryIndicator ?? null;
        if (this._wifiIcon) {
            this._wifiIcon.set_style('icon-size: 20px; padding: 0 1px;');
            const drawWifi = () => {
                const g = this._wifiIcon.gicon;
                if (!g || g === this._wifiMine || !(g instanceof Gio.ThemedIcon))
                    return;
                const m = g.get_names()[0]?.match(/^network-wireless-signal-(\w+)-symbolic$/);
                if (!m || !(m[1] in WIFI_BARS))
                    return;
                this._wifiMine = Gio.BytesIcon.new(new GLib.Bytes(new TextEncoder().encode(wifiSvg(WIFI_BARS[m[1]]))));
                this._wifiOrig = g;
                this._wifiIcon.gicon = this._wifiMine;
            };
            this._wifiId = this._wifiIcon.connect('notify::gicon', drawWifi);
            drawWifi();
        }

        // Pas d'icône de son dans la barre (le réglage reste dans le menu)
        this._volume = qs._volumeOutput;
        this._volume.hide();
        this._volumeId = this._volume.connect('notify::visible', v => v.visible && v.hide());

        // Icône Centre de contrôle à la fin
        this._cc = new St.Icon({
            gicon: Gio.FileIcon.new(Gio.File.new_for_path(`${this.path}/control-center.svg`)),
            style_class: 'system-status-icon',
        });
        qs._indicators.add_child(this._cc);

        // Horloge tout à droite, format « Lun. 10/03 17:31 »
        this._clock = dateMenu.container;
        this._clock.get_parent().remove_child(this._clock);
        Main.panel._rightBox.add_child(this._clock);

        this._label = dateMenu._clockDisplay;
        this._wallClock = dateMenu._clock;
        const sync = () => {
            const now = GLib.DateTime.new_now_local();
            this._label.text = `${DAYS[now.get_day_of_week() % 7]} ${now.format('%d/%m %H:%M')}`;
        };
        this._clockId = this._wallClock.connect('notify::clock', sync);
        sync();
    }

    disable() {
        this._wsIds.forEach(id => global.workspace_manager.disconnect(id));
        this._ws.destroy();
        this._ws = null;

        this._tracker.disconnect(this._focusId);
        this._appName.destroy();
        this._apple.destroy();
        this._apple = this._appName = this._tracker = null;
        this._activities.show();

        const qs = Main.panel.statusArea.quickSettings;

        qs._indicators.set_child_above_sibling(qs._system, null);

        this._battIcon.disconnect(this._battId);
        this._battIcon.set_style(null);
        this._mine = null;
        this._sys._sync();

        if (this._wifiIcon) {
            this._wifiIcon.disconnect(this._wifiId);
            this._wifiIcon.set_style(null);
            if (this._wifiIcon.gicon === this._wifiMine && this._wifiOrig)
                this._wifiIcon.gicon = this._wifiOrig;
            this._wifiIcon = this._wifiMine = this._wifiOrig = null;
        }

        this._volume.disconnect(this._volumeId);
        this._volume.show();
        qs._volumeOutput._sync?.();

        this._cc.destroy();
        this._cc = null;

        this._wallClock.disconnect(this._clockId);
        this._label.text = this._wallClock.clock;

        this._clock.get_parent().remove_child(this._clock);
        Main.panel._centerBox.insert_child_at_index(this._clock, 0);
        this._clock = null;
    }
}
