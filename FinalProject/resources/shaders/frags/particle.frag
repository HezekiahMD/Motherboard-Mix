#version 300 es
precision mediump float;

in float outLife;
in vec3  outColor;

uniform vec3  uTint;       // per-ball color
uniform float uIntensity;  // 0..1 brightness multiplier

out vec4 fragColor;

void main() {
  // gl_PointCoord goes 0..1 across the sprite.
  vec2 uv = gl_PointCoord;

  // Distance from the nearest edge of the square, in 0..0.5 range.
  // 0.5 = center, 0.0 = edge.
  float edgeDist = min(min(uv.x, 1.0 - uv.x),
                       min(uv.y, 1.0 - uv.y));

  // Border thickness in normalized sprite space.
  // ~0.12 looks good at typical point sizes; tune to taste.
  const float border = 0.12;

  // Same fade math as before, so life-based fade still works.
  float fade = smoothstep(0.0, 0.15, outLife) * outLife;

  vec3 fillColor  = outColor * uTint * uIntensity;
  vec3 borderColor = vec3(0.0);           // black outline

  if (edgeDist < border) {
    // Outside the fill area → draw the outline.
    fragColor = vec4(borderColor, fade);
  } else {
    // Inside → draw the sparkle color.
    fragColor = vec4(fillColor, fade);
  }
}