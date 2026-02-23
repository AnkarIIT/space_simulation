import * as THREE from 'three';
import { PLANET_VISUAL_SCALE, toVisual } from './constants.js';

/**
 * Procedural texture generation for planets
 */
function generateProceduralTexture(type, color, size = 512) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base color
    const hex = '#' + new THREE.Color(color).getHexString();
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, size, size);

    if (type === 'rocky') {
        // Craters and terrain noise
        for (let i = 0; i < 200; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const r = Math.random() * 15 + 2;
            const darken = Math.random() * 40 - 20;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${128 + darken}, ${128 + darken}, ${128 + darken}, 0.3)`;
            ctx.fill();
        }
    } else if (type === 'gas') {
        // Horizontal bands
        for (let y = 0; y < size; y++) {
            const wave = Math.sin(y * 0.05) * 30 + Math.sin(y * 0.12 + 1.5) * 15;
            const brightness = 128 + wave;
            ctx.fillStyle = `rgba(${brightness}, ${brightness * 0.8}, ${brightness * 0.6}, 0.15)`;
            ctx.fillRect(0, y, size, 1);
        }
        // Storm spots
        for (let i = 0; i < 5; i++) {
            const x = Math.random() * size;
            const y = size * 0.3 + Math.random() * size * 0.4;
            const rx = 20 + Math.random() * 30;
            const ry = 10 + Math.random() * 15;
            ctx.beginPath();
            ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(200, 120, 80, 0.25)`;
            ctx.fill();
        }
    } else if (type === 'ice') {
        // Subtle banding with icy tones
        for (let y = 0; y < size; y++) {
            const wave = Math.sin(y * 0.03) * 20;
            ctx.fillStyle = `rgba(${150 + wave}, ${200 + wave * 0.5}, ${220}, 0.1)`;
            ctx.fillRect(0, y, size, 1);
        }
    }

    return new THREE.CanvasTexture(canvas);
}

function generateEarthTexture(size = 1024) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Ocean
    ctx.fillStyle = '#1a4080';
    ctx.fillRect(0, 0, size, size);

    // Continents (simplified procedural)
    const continents = [
        { x: 0.25, y: 0.35, rx: 0.08, ry: 0.12 }, // Africa
        { x: 0.2, y: 0.25, rx: 0.06, ry: 0.06 },  // Europe
        { x: 0.6, y: 0.3, rx: 0.12, ry: 0.1 },    // Asia
        { x: 0.85, y: 0.35, rx: 0.05, ry: 0.15 },  // Americas
        { x: 0.75, y: 0.35, rx: 0.04, ry: 0.08 },  // Americas 2
        { x: 0.35, y: 0.7, rx: 0.06, ry: 0.04 },   // Australia
    ];

    continents.forEach(c => {
        ctx.beginPath();
        ctx.ellipse(c.x * size, c.y * size, c.rx * size, c.ry * size, Math.random() * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#2d8a4e';
        ctx.fill();
        // Desert areas
        ctx.beginPath();
        ctx.ellipse(c.x * size + 10, c.y * size + 5, c.rx * size * 0.4, c.ry * size * 0.3, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#c4a84d';
        ctx.fill();
    });

    // Ice caps
    ctx.fillStyle = '#e8e8f0';
    ctx.fillRect(0, 0, size, size * 0.06);
    ctx.fillRect(0, size * 0.94, size, size * 0.06);

    // Clouds
    for (let i = 0; i < 80; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.beginPath();
        ctx.ellipse(x, y, 15 + Math.random() * 40, 5 + Math.random() * 15, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.fill();
    }

    return new THREE.CanvasTexture(canvas);
}

function generateSunTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.15, 'rgba(255, 255, 200, 0.9)');
    gradient.addColorStop(0.4, 'rgba(255, 200, 50, 0.5)');
    gradient.addColorStop(0.7, 'rgba(255, 100, 0, 0.2)');
    gradient.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    return canvas;
}

export function createSun(data) {
    const group = new THREE.Group();
    const sunVisualRadius = Math.log10(data.radius + 1) * PLANET_VISUAL_SCALE * 80;

    // Core sphere
    const geo = new THREE.SphereGeometry(sunVisualRadius, 64, 64);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff8e0 });
    const core = new THREE.Mesh(geo, mat);
    group.add(core);

    // Volumetric corona (multiple glow layers)
    const glowTex = new THREE.CanvasTexture(generateSunTexture());
    for (let i = 0; i < 5; i++) {
        const spriteMat = new THREE.SpriteMaterial({
            map: glowTex,
            color: new THREE.Color().setHSL(0.1 - i * 0.01, 1, 0.6),
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const sprite = new THREE.Sprite(spriteMat);
        const s = sunVisualRadius * (3 + i * 1.5);
        sprite.scale.set(s, s, 1);
        group.add(sprite);
    }

    // Point light
    const light = new THREE.PointLight(0xfff5e0, 8, 0, 0.8);
    light.castShadow = true;
    light.shadow.mapSize.width = 4096;
    light.shadow.mapSize.height = 4096;
    light.shadow.camera.near = 0.1;
    light.shadow.camera.far = 5000;
    light.shadow.bias = -0.0001;
    group.add(light);

    group.userData.sunVisualRadius = sunVisualRadius;
    return group;
}

export function createPlanet(data) {
    const visualRadius = Math.log10(data.radius + 1) * PLANET_VISUAL_SCALE * 12;
    const geo = new THREE.SphereGeometry(visualRadius, 64, 64);

    let texture;
    if (data.name === 'Earth') {
        texture = generateEarthTexture();
    } else {
        texture = generateProceduralTexture(data.type || 'rocky', data.color);
    }

    const mat = new THREE.MeshStandardMaterial({
        map: texture,
        roughness: data.type === 'gas' ? 0.6 : 0.85,
        metalness: 0.05,
    });

    const planet = new THREE.Mesh(geo, mat);
    planet.castShadow = true;
    planet.receiveShadow = true;

    // Axial tilt
    if (data.axialTilt) {
        planet.rotation.z = THREE.MathUtils.degToRad(data.axialTilt);
    }

    // Orbit preview circle
    if (data.distance > 0) {
        const orbitVis = toVisual({ x: data.distance, y: 0, z: 0 });
        const orbitR = Math.sqrt(orbitVis.x * orbitVis.x + orbitVis.z * orbitVis.z);
        const pts = [];
        for (let i = 0; i <= 256; i++) {
            const a = (i / 256) * Math.PI * 2;
            pts.push(new THREE.Vector3(Math.cos(a) * orbitR, 0, Math.sin(a) * orbitR));
        }
        const orbitGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const orbitMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08 });
        var orbitLine = new THREE.Line(orbitGeo, orbitMat);
    }

    // Saturn rings
    let rings = null;
    if (data.hasRings) {
        const innerR = Math.log10(data.ringInner + 1) * PLANET_VISUAL_SCALE * 12;
        const outerR = Math.log10(data.ringOuter + 1) * PLANET_VISUAL_SCALE * 12;
        const ringGeo = new THREE.RingGeometry(innerR, outerR, 128);
        const ringMat = new THREE.MeshStandardMaterial({
            color: 0xd4c8a0,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.6,
            roughness: 0.9,
        });
        rings = new THREE.Mesh(ringGeo, ringMat);
        rings.rotation.x = Math.PI / 2;
        rings.receiveShadow = true;
        planet.add(rings);
    }

    return { mesh: planet, orbitLine: orbitLine || null, visualRadius };
}

export function createAsteroidBelt() {
    const count = 8000;
    const baseGeo = new THREE.TetrahedronGeometry(0.04, 0);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 1.0, flatShading: true });
    const instancedMesh = new THREE.InstancedMesh(baseGeo, baseMat, count);

    const dummy = new THREE.Object3D();
    const innerR = 85;  // visual space
    const outerR = 110;

    for (let i = 0; i < count; i++) {
        const r = innerR + Math.random() * (outerR - innerR);
        const theta = Math.random() * Math.PI * 2;
        const y = (Math.random() - 0.5) * 3;
        dummy.position.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
        dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
        const s = 0.3 + Math.random() * 1.5;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        instancedMesh.setMatrixAt(i, dummy.matrix);
    }

    instancedMesh.instanceMatrix.needsUpdate = true;
    return instancedMesh;
}

export function createStarfield() {
    const geo = new THREE.BufferGeometry();
    const verts = [];
    const colors = [];
    const sizes = [];

    for (let i = 0; i < 30000; i++) {
        verts.push(
            THREE.MathUtils.randFloatSpread(15000),
            THREE.MathUtils.randFloatSpread(15000),
            THREE.MathUtils.randFloatSpread(15000)
        );
        // Vary star colors: white, bluish, yellowish, reddish
        const temp = Math.random();
        if (temp < 0.6) colors.push(1, 1, 1);
        else if (temp < 0.75) colors.push(0.7, 0.8, 1);
        else if (temp < 0.9) colors.push(1, 0.95, 0.7);
        else colors.push(1, 0.6, 0.4);
        sizes.push(0.5 + Math.random() * 2);
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
        size: 1.0,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        sizeAttenuation: false
    });
    return new THREE.Points(geo, mat);
}
