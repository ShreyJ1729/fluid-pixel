precision highp float;

uniform sampler2D uTexture;

varying vec2 vUv;

void main() {
    vec3 color = texture2D(uTexture, vUv).rgb;

    // Subtle tone mapping for slight bloom feel
    color = color / (1.0 + color * 0.1);

    // Very slight vignette
    vec2 uv = vUv * 2.0 - 1.0;
    float vignette = 1.0 - dot(uv, uv) * 0.08;
    color *= vignette;

    gl_FragColor = vec4(color, 1.0);
}
