import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

// Shell.GLSLEffect builds its pipeline once per class, so each enable()
// registers a fresh class: editing shader.glsl then only needs a
// disable/enable, not a new login.
let classCount = 0;

function makeEffectClass(code) {
    return GObject.registerClass({GTypeName: `VibranceEffect${classCount++}`},
    class extends Shell.GLSLEffect {
        vfunc_build_pipeline() {
            const hook = Cogl.SnippetHook ? Cogl.SnippetHook.FRAGMENT : Shell.SnippetHook.FRAGMENT;
            this.add_glsl_snippet(hook, 'uniform float amount;', code, false);
        }

        setAmount(value) {
            this.set_uniform_float(this.get_uniform_location('amount'), 1, [value]);
            this.queue_repaint();
        }
    });
}

export default class VibranceExtension extends Extension {
    enable() {
        const [, bytes] = GLib.file_get_contents(`${this.path}/shader.glsl`);
        const VibranceEffect = makeEffectClass(new TextDecoder().decode(bytes));

        this._settings = this.getSettings();
        this._effect = new VibranceEffect();

        // Set the value before showing the effect: an unset uniform is 0 (black and white)
        this._sync = () => this._effect.setAmount(this._settings.get_double('amount'));
        this._changedId = this._settings.connect('changed::amount', this._sync);
        this._sync();

        // With uiGroup redirected offscreen, Mutter's culling skips the wallpaper
        // (black/white background). draw-flags.txt lists Clutter.DrawDebugFlag
        // names to set while enabled, e.g. DISABLE_CULLING; editable without re-login.
        this._drawFlags = 0;
        try {
            const [, flagBytes] = GLib.file_get_contents(`${this.path}/draw-flags.txt`);
            for (const name of new TextDecoder().decode(flagBytes).split(/\s+/).filter(Boolean))
                this._drawFlags |= Clutter.DrawDebugFlag[name] ?? 0;
        } catch {}
        Clutter.add_debug_flags(0, this._drawFlags, 0);

        Main.layoutManager.uiGroup.add_effect(this._effect);

        // Keep the effect on fullscreen games and videos too
        // (GNOME 50 has no Meta.disable_unredirect_for_display)
        global.compositor.disable_unredirect();
    }

    disable() {
        this._settings.disconnect(this._changedId);
        Main.layoutManager.uiGroup.remove_effect(this._effect);
        Clutter.remove_debug_flags(0, this._drawFlags, 0);
        global.compositor.enable_unredirect();
        this._effect = null;
        this._settings = null;
    }
}
