import * as THREE from 'three';
import { G, toVisual, PLANET_VISUAL_SCALE } from './constants.js';

/**
 * Spacecraft System — Launch, Thrust, Re-entry, Docking
 */

const reentryVertexShader = `
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const reentryFragmentShader = `
uniform float heatIntensity;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
    float rim = 1.0 - max(dot(vViewDir, vNormal), 0.0);
    rim = pow(rim, 2.0);

    vec3 coolColor = vec3(1.0, 0.3, 0.0);
    vec3 hotColor = vec3(1.0, 1.0, 0.5);
    vec3 heatColor = mix(coolColor, hotColor, heatIntensity);

    float alpha = rim * heatIntensity;
    gl_FragColor = vec4(heatColor, alpha);
}
`;

export class SpacecraftSystem {
    constructor(scene, workerRef) {
        this.scene = scene;
        this.worker = workerRef;
        this.spacecraft = null;
        this.reentryShield = null;
        this.trail = null;
        this.trailPoints = [];
        this.maxTrailPoints = 1000;
    }

    /**
     * Launch from Earth surface
     */
    launch(earthBody, params) {
        const { thrustVector, fuelMass, exhaustVelocity, burnRate, craftMass } = params;

        // Position slightly above Earth
        const earthPos = earthBody.pos;
        const launchOffset = earthBody.radius + 100; // 100km above surface
        const launchDir = new THREE.Vector3(0, 1, 0); // Launch "up"

        const pos = {
            x: earthPos.x + launchDir.x * launchOffset,
            y: earthPos.y + launchDir.y * launchOffset,
            z: earthPos.z + launchDir.z * launchOffset
        };

        // Start with Earth's velocity + small upward push
        const vel = {
            x: earthBody.vel.x + thrustVector.x * 0.01,
            y: earthBody.vel.y + thrustVector.y * 0.01,
            z: earthBody.vel.z + thrustVector.z * 0.01
        };

        // Visual mesh
        const geo = new THREE.ConeGeometry(0.15, 0.5, 8);
        const mat = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8, roughness: 0.2 });
        this.spacecraft = new THREE.Mesh(geo, mat);
        this.spacecraft.castShadow = true;
        this.scene.add(this.spacecraft);

        // Re-entry heat shield
        const shieldGeo = new THREE.SphereGeometry(0.25, 16, 16);
        const shieldMat = new THREE.ShaderMaterial({
            vertexShader: reentryVertexShader,
            fragmentShader: reentryFragmentShader,
            uniforms: { heatIntensity: { value: 0.0 } },
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.reentryShield = new THREE.Mesh(shieldGeo, shieldMat);
        this.scene.add(this.reentryShield);

        // Exhaust trail
        const trailGeo = new THREE.BufferGeometry();
        const trailMat = new THREE.LineBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.5 });
        this.trail = new THREE.Line(trailGeo, trailMat);
        this.scene.add(this.trail);
        this.trailPoints = [];

        // Send to physics worker
        this.worker.postMessage({
            type: 'addBody',
            data: {
                name: 'Spacecraft',
                mass: craftMass + fuelMass,
                pos: pos,
                vel: vel,
                radius: 0.01,
                thrust: {
                    dx: thrustVector.x,
                    dy: thrustVector.y,
                    dz: thrustVector.z,
                    fuelMass: fuelMass,
                    exhaustVelocity: exhaustVelocity,
                    burnRate: burnRate
                }
            }
        });

        return 'Spacecraft';
    }

    /**
     * Update visuals from physics state
     */
    update(bodyState, earthBody) {
        if (!this.spacecraft || !bodyState) return;

        const vp = toVisual(bodyState.pos);
        this.spacecraft.position.set(vp.x, vp.y, vp.z);
        this.reentryShield.position.copy(this.spacecraft.position);

        // Point spacecraft in velocity direction
        const vel = bodyState.vel;
        const velVec = new THREE.Vector3(vel.x, vel.y, vel.z).normalize();
        if (velVec.length() > 0) {
            this.spacecraft.lookAt(
                this.spacecraft.position.clone().add(velVec)
            );
        }

        // Re-entry heat based on proximity to Earth and speed
        if (earthBody) {
            const dx = bodyState.pos.x - earthBody.pos.x;
            const dy = bodyState.pos.y - earthBody.pos.y;
            const dz = bodyState.pos.z - earthBody.pos.z;
            const distToEarth = Math.sqrt(dx * dx + dy * dy + dz * dz);
            const altitude = distToEarth - earthBody.radius;
            const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z);

            // Heat increases below 120km altitude at high speed
            if (altitude < 120 && altitude > 0 && speed > 5) {
                const heat = Math.min(1.0, (120 - altitude) / 120 * (speed / 10));
                this.reentryShield.material.uniforms.heatIntensity.value = heat;
            } else {
                this.reentryShield.material.uniforms.heatIntensity.value = 0;
            }
        }

        // Trail
        this.trailPoints.push(this.spacecraft.position.clone());
        if (this.trailPoints.length > this.maxTrailPoints) this.trailPoints.shift();
        this.trail.geometry.setFromPoints(this.trailPoints);

        // Engine exhaust color (changes with fuel)
        if (bodyState.thrust && bodyState.thrust.fuelMass > 0) {
            this.trail.material.color.setHex(0xff4400);
        } else {
            this.trail.material.color.setHex(0x666666);
        }
    }

    remove() {
        if (this.spacecraft) this.scene.remove(this.spacecraft);
        if (this.reentryShield) this.scene.remove(this.reentryShield);
        if (this.trail) this.scene.remove(this.trail);
        this.spacecraft = null;
        this.worker.postMessage({ type: 'removeBody', data: { id: 'Spacecraft' } });
    }
}

/**
 * ISS Docking Target
 */
export function createISS(scene) {
    const group = new THREE.Group();

    // Main body
    const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.08, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.7, roughness: 0.3 })
    );
    group.add(body);

    // Solar panels
    for (let side = -1; side <= 1; side += 2) {
        const panel = new THREE.Mesh(
            new THREE.BoxGeometry(0.02, 0.4, 0.12),
            new THREE.MeshStandardMaterial({ color: 0x2244aa, metalness: 0.3, roughness: 0.5 })
        );
        panel.position.set(side * 0.12, 0, 0);
        group.add(panel);
    }

    group.castShadow = true;
    scene.add(group);
    return group;
}
