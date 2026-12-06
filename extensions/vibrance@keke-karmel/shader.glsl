// Same maths as ~/.config/hypr/shaders/vibrance.glsl:
// BT.709 luminance, then mix(grey, colour, amount), clamped to [0, 1].
// The screen is opaque: force alpha to 1, otherwise the wallpaper (drawn
// without a valid alpha) is treated as transparent and shows up white.
vec3 c = cogl_color_out.rgb;
float l = dot(c, vec3(0.2125, 0.7154, 0.0721));
cogl_color_out = vec4(clamp(mix(vec3(l), c, amount), 0.0, 1.0), 1.0);
