#version 300 es
precision mediump float;

//Input Vars
in vec3 aVertexPosition;
in vec3 aVertexNormal;
in vec2 aTexcoord;

//Output Vars
out vec2 outTexcoord;
out vec3 outNormal;
out vec3 outViewPos;//view-space position

//Uniforms
uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform mat3 uNormalMatrix;
uniform vec3 uLightDirection;

void main() {
  vec4 viewPos = uModelViewMatrix * vec4(aVertexPosition, 1.0);
  gl_Position = uProjectionMatrix * viewPos;

  outTexcoord = aTexcoord;

  //Interpolate the normal (normalized per-fragment in the FS).
  outNormal   = normalize(uNormalMatrix * aVertexNormal);
  outViewPos = viewPos.xyz;
}