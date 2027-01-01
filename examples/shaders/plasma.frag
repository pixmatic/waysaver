// Title:  Plasma
// Author: waysaver
// Desc:   Soft colors melting into each other, like the demos of the 90s.

void mainImage(out vec4 color, in vec2 pixel) {
    // The short side is 1, so that it looks the same on any screen.
    vec2 p = pixel / min(iResolution.x, iResolution.y);
    vec2 center = vec2(1.0 + 0.5 * sin(iTime * 0.23), 0.5 + 0.4 * cos(iTime * 0.31));
    float v = sin(p.x * 7.0 + iTime * 0.6)
            + sin(p.y * 7.0 + iTime * 0.8)
            + sin((p.x + p.y) * 6.0 + iTime * 0.4)
            + sin(length(p - center) * 12.0 - iTime);
    color = vec4(0.5 + 0.5 * sin(v * 1.5 + iTime * 0.2 + vec3(0.0, 2.1, 4.2)), 1.0);
}
