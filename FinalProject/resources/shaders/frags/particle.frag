#version 300 es
precision mediump float;

//Inputs
in float outLife;
in vec3 outColor;

//Output
out vec4 fragColor;

//Particle uniforms
uniform vec3 uTint; // per-ball color
uniform float uIntensity; // 0..1 brightness multiplier

void main() {
//Life-based fade.
float fade = smoothstep(0.0, 0.15, outLife) * outLife;

//Final fill color.
vec3 fillColor = outColor * uTint * uIntensity;

fragColor = vec4(fillColor, fade);
}
