import Adw from 'gi://Adw';
import Gio from 'gi://Gio';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class VibrancePrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        window._settings = settings;

        const row = Adw.SpinRow.new_with_range(0.0, 4.0, 0.05);
        row.title = 'Saturation';
        row.subtitle = '1.0 = normal · 2.2 = comme Hyprland · 0 = noir et blanc';
        row.digits = 2;
        settings.bind('amount', row, 'value', Gio.SettingsBindFlags.DEFAULT);

        const group = new Adw.PreferencesGroup();
        group.add(row);
        const page = new Adw.PreferencesPage();
        page.add(group);
        window.add(page);
    }
}
