#version 300 es

in vec3 aSeed;      // random values in [0,1), per point (constant)
in vec3 aDir;       // unit direction on sphere, per point (constant)
in float aPhase;    // random offset in [0,1) for lifetime staggering

uniform mat4 uModelViewMatrix;   // ball's model-view
uniform mat4 uProjectionMatrix;
uniform float uTime;             // seconds
uniform float uBallRadius;       // world-space radius of the ball
uniform float uLifetime;         // seconds per sparkle cycle (e.g. 0.8)
uniform float uPopSpeed;         // world units/sec the sparkle drifts out
uniform float uRiseSpeed;        // upward bias
uniform float uBasePointSize;    // pixels at life=1

out float outLife;               // 1..0 fade
out vec3  outColor;

void main() {
  // Normalized lifetime for this point: 0..1 sawtooth, staggered by aPhase.
  float t = fract(uTime / uLifetime + aPhase);   // 0 at birth, 1 at death
  float life = 1.0 - t;                          // 1 -> 0

  // Position: start on the sphere surface, drift outward + upward.
  vec3 local = aDir * uBallRadius
             + aDir * (uPopSpeed * t)
             + vec3(0.0, uRiseSpeed * t * t, 0.0);

  vec4 viewPos = uModelViewMatrix * vec4(local, 1.0);
  gl_Position = uProjectionMatrix * viewPos;

  // Size shrinks with life; also fade.
  gl_PointSize = uBasePointSize * (0.4 + 0.6 * life);
  outLife = life;

  // Per-point tint jitter from the seed; the ball's own color is set via uniform.
  outColor = vec3(0.7 + 0.3 * aSeed.x,
                  0.7 + 0.3 * aSeed.y,
                  0.7 + 0.3 * aSeed.z);
}