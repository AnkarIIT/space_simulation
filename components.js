import * as THREE from 'three';
import { RADIUS_SCALE, DISTANCE_SCALE } from './constants.js';

const textureLoader = new THREE.TextureLoader();

// Helper to get NASA-style placeholder textures or colors
function getPlanetMaterial(name, color) {
    return new THREE.MeshStandardMaterial({
        color: color,
        roughness: 0.8,
        metalness: 0.1,
        flatShading: false
    });
}

export function createSun(data) {
    const sunGroup = new THREE.Group();

    // Core
    const geometry = new THREE.SphereGeometry(data.radius * RADIUS_SCALE * 0.1, 64, 64);
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff }); // Bright white core
    const core = new THREE.Mesh(geometry, material);
    sunGroup.add(core);

    // Volumetric Glow (Layers of sprites)
    const spriteMaterial = new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(generateSunTexture()),
        color: 0xffcc00,
        transparent: true,
        blending: THREE.AdditiveBlending
    });

    for (let i = 0; i < 3; i++) {
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.scale.set(data.radius * RADIUS_SCALE * 0.4 * (1 + i * 0.2), data.radius * RADIUS_SCALE * 0.4 * (1 + i * 0.2), 1);
        sunGroup.add(sprite);
    }

    // Main Light
    const light = new THREE.PointLight(0xffffff, 5, 5000 * DISTANCE_SCALE, 0.5);
    light.castShadow = true;
    light.shadow.mapSize.width = 2048;
    light.shadow.mapSize.height = 2048;
    sunGroup.add(light);

    return sunGroup;
}

function generateSunTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.2, 'rgba(255, 255, 128, 0.8)');
    gradient.addColorStop(0.5, 'rgba(255, 128, 0, 0.4)');
    gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    return canvas;
}

export function createPlanet(data) {
    const visualRadius = data.radius * RADIUS_SCALE;
    const geometry = new THREE.SphereGeometry(visualRadius, 64, 64);
    const material = getPlanetMaterial(data.name, data.color);
    const planet = new THREE.Mesh(geometry, material);
    planet.castShadow = true;
    planet.receiveShadow = true;

    // Orbit line
    const orbitPoints = [];
    const segments = 256;
    const radius = data.distance * DISTANCE_SCALE;
    for (let i = 0; i <= segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        orbitPoints.push(new THREE.Vector3(Math.cos(theta) * radius, 0, Math.sin(theta) * radius));
    }
    const orbitGeometry = new THREE.BufferGeometry().setFromPoints(orbitPoints);
    const orbitMaterial = new THREE.LineBasicMaterial({ color: 0x666666, transparent: true, opacity: 0.2 });
    const orbitLine = new THREE.Line(orbitGeometry, orbitMaterial);

    return { mesh: planet, orbitLine: orbitLine };
}

export function createAsteroidBelt() {
    const asteroidCount = 5000;
    const geometry = new THREE.InstancedBufferGeometry();
    const baseGeometry = new THREE.DodecahedronGeometry(0.1, 0);
    geometry.index = baseGeometry.index;
    geometry.attributes.position = baseGeometry.attributes.position;

    const offsets = [];
    const scales = [];
    const innerRadius = 300 * DISTANCE_SCALE;
    const outerRadius = 500 * DISTANCE_SCALE;

    for (let i = 0; i < asteroidCount; i++) {
        const radius = innerRadius + Math.random() * (outerRadius - innerRadius);
        const theta = Math.random() * Math.PI * 2;
        const phi = (Math.random() - 0.5) * 0.1; // Small vertical spread

        const x = radius * Math.cos(theta);
        const y = radius * Math.sin(phi);
        const z = radius * Math.sin(theta);

        offsets.push(x, y, z);
        scales.push(Math.random() * 0.5 + 0.1);
    }

    geometry.setAttribute('offset', new THREE.InstancedBufferAttribute(new Float32Array(offsets), 3));
    geometry.setAttribute('scale', new THREE.InstancedBufferAttribute(new Float32Array(scales), 1));

    const material = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.9 });

    // Custom shader to apply offsets
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = `
            attribute vec3 offset;
            attribute float scale;
            ${shader.vertexShader}
        `.replace(
            `#include <begin_vertex>`,
            `
            vec3 transformed = vec3( position ) * scale + offset;
            `
        );
    };

    const mesh = new THREE.Mesh(geometry, material);
    return mesh;
}

export function createStarfield() {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    const colors = [];
    for (let i = 0; i < 20000; i++) {
        const x = THREE.MathUtils.randFloatSpread(10000);
        const y = THREE.MathUtils.randFloatSpread(10000);
        const z = THREE.MathUtils.randFloatSpread(10000);
        vertices.push(x, y, z);
        const r = 0.8 + Math.random() * 0.2;
        const g = 0.8 + Math.random() * 0.2;
        const b = 0.8 + Math.random() * 0.2;
        colors.push(r, g, b);
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({ size: 1.2, vertexColors: true, transparent: true, opacity: 0.8 });
    return new THREE.Points(geometry, material);
}
