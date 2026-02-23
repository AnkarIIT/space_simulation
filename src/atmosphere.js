import * as THREE from 'three';

/**
 * Atmospheric Scattering Shader for Earth
 * Rayleigh + Mie scattering approximation
 */

const atmosphereVertexShader = `
varying vec3 vNormal;
varying vec3 vWorldPos;

void main() {
    vNormal = normalize(normalMatrix * normal);
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const atmosphereFragmentShader = `
uniform vec3 sunPosition;
uniform vec3 atmosphereColor;
uniform float atmosphereIntensity;

varying vec3 vNormal;
varying vec3 vWorldPos;

void main() {
    // View direction
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    // Sun direction
    vec3 sunDir = normalize(sunPosition - vWorldPos);

    // Fresnel-like rim glow (Rayleigh approximation)
    float rim = 1.0 - max(dot(viewDir, vNormal), 0.0);
    rim = pow(rim, 3.0) * atmosphereIntensity;

    // Mie forward scattering
    float sunAlignment = max(dot(sunDir, viewDir), 0.0);
    float mie = pow(sunAlignment, 8.0) * 0.3;

    // Rayleigh color shift (blue on limb, warm on sun side)
    vec3 rayleigh = atmosphereColor * rim;
    vec3 sunset = vec3(1.0, 0.4, 0.1) * mie * rim;

    vec3 finalColor = rayleigh + sunset;
    float alpha = rim * 0.8 + mie * 0.2;

    gl_FragColor = vec4(finalColor, alpha);
}
`;

export function createAtmosphere(planetMesh, data, planetVisualRadius) {
    const atmosphereRadius = planetVisualRadius * 1.08;
    const geo = new THREE.SphereGeometry(atmosphereRadius, 64, 64);
    const mat = new THREE.ShaderMaterial({
        vertexShader: atmosphereVertexShader,
        fragmentShader: atmosphereFragmentShader,
        uniforms: {
            sunPosition: { value: new THREE.Vector3(0, 0, 0) },
            atmosphereColor: { value: new THREE.Color(data.atmosphereColor || 0x4488ff) },
            atmosphereIntensity: { value: 1.5 },
        },
        transparent: true,
        side: THREE.BackSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });

    const atmosphere = new THREE.Mesh(geo, mat);
    return atmosphere;
}

export function updateAtmosphere(atmosphereMesh, sunWorldPosition) {
    if (atmosphereMesh && atmosphereMesh.material.uniforms) {
        atmosphereMesh.material.uniforms.sunPosition.value.copy(sunWorldPosition);
    }
}
