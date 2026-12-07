#version 300 es
precision mediump float;

//Inputs
in vec2 outTexcoord;
in vec3 outNormal;
in vec3 outViewPos;

//Output
out vec4 fragColor;

//Texture and material uniforms
uniform sampler2D uTexture;
uniform vec3  uMaterialAmbient;
uniform vec3  uMaterialDiffuse;
uniform vec3  uMaterialSpecular;
uniform float uMaterialShininess;

//Directional light uniforms
uniform vec3  uLightColor;
uniform float uLightIntensity;
uniform vec3  uLightDirection;
uniform float uAmbientStrength;

//Spotlight uniforms
uniform vec3  uSpotPosition;
uniform vec3  uSpotDirection;
uniform vec3  uSpotColor;
uniform float uSpotInnerCos;
uniform float uSpotOuterCos;
uniform float uSpotIntensity;

void main() {
  vec4 texColor = texture(uTexture, outTexcoord);

  //Per-fragment Phong basis vectors.
  vec3 N = normalize(outNormal);
  vec3 V = normalize(-outViewPos);

  //Directional light
  vec3 L = normalize(uLightDirection);
  vec3 R = reflect(-L, N);

  float NdotL = max(dot(N, L), 0.0);
  float spec  = pow(max(dot(R, V), 0.0), uMaterialShininess);

  vec3 ambient  = uMaterialAmbient * uLightColor * uLightIntensity;
  vec3 diffuse  = texColor.rgb * NdotL * uLightColor * uLightIntensity;
  vec3 specular = uMaterialSpecular * uLightColor * uLightIntensity * spec;

  vec3 lighting = ambient * uAmbientStrength + (diffuse + specular) * (1.0 - uAmbientStrength * 0.5);

  //Spotlight
  vec3 toLight = uSpotPosition - outViewPos;
  float dist = length(toLight);
  vec3 Ls = toLight / max(dist, 0.0001);

  //Cone falloff
  float cosAngle = dot(-Ls, normalize(uSpotDirection));
  float cone = smoothstep(uSpotOuterCos, uSpotInnerCos, cosAngle);

  //Distance attenuation
  float atten = 1.0 / (1.0 + 0.1 * dist + 0.01 * dist * dist);

  //Lambert diffuse and specular from the same reflection vector
  float spotDiffuse = max(dot(N, Ls), 0.0);
  vec3  Rs = reflect(-Ls, N);
  float sSpec = pow(max(dot(Rs, V), 0.0), uMaterialShininess);

  vec3 spotLighting = uSpotColor * uSpotIntensity * cone * atten * (texColor.rgb * spotDiffuse + uMaterialSpecular * sSpec);

  //Combining color changes
  vec3 newColor = lighting + spotLighting;

  fragColor = vec4(newColor, texColor.a);
}