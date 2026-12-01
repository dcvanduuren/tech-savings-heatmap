export const ATMOSPHERE_VERTEX = `
varying vec3 vNormal;
varying vec3 vPositionVector;
void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vPositionVector = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
}
`;

export const ATMOSPHERE_FRAGMENT = `
varying vec3 vNormal;
varying vec3 vPositionVector;
void main() {
    float rim = 1.0 - max(0.0, dot(vNormal, vPositionVector));
    float intensity = pow(rim, 3.0) * 1.15;
    vec3 innerColor = vec3(0.32, 0.58, 0.96);
    vec3 outerColor = vec3(0.80, 0.90, 1.0);
    vec3 col = mix(innerColor, outerColor, pow(rim, 2.0));
    gl_FragColor = vec4(col, intensity * 0.78);
}
`;

export const OUTER_HALO_VERTEX = `
varying vec3 vNormal;
void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const OUTER_HALO_FRAGMENT = `
varying vec3 vNormal;
void main() {
    float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.6);
    vec3 haloColor = vec3(0.24, 0.50, 0.92);
    gl_FragColor = vec4(haloColor, max(0.0, intensity * 0.65));
}
`;
