import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PLANET_DATA, ISS_DATA, G, toVisual, PLANET_VISUAL_SCALE, logScale } from './constants.js';
import { createRenderer, createPostProcessing } from './renderer.js';
import { createSun, createPlanet, createAsteroidBelt, createStarfield } from './celestial.js';
import { createAtmosphere, updateAtmosphere } from './atmosphere.js';
import { createSkybox } from './skybox.js';
import { EclipseSystem } from './eclipse.js';
import { LagrangeSystem } from './lagrange.js';
import { SpacecraftSystem, createISS } from './spacecraft.js';
import { UIManager } from './ui.js';

// ── Scene ──
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 50000);
const renderer = createRenderer(document.querySelector('#canvas'));

// Skybox
scene.background = createSkybox();

// Postprocessing
const { composer, bloom } = createPostProcessing(renderer, scene, camera);

// Camera
const initialCamDist = 250;
camera.position.set(0, initialCamDist * 0.5, initialCamDist);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.5;
controls.maxDistance = 5000;

// Ambient
scene.add(new THREE.AmbientLight(0x111122, 0.3));

// ── State ──
let timeScale = 1;
let cameraMode = 'free';
let focusedBody = null;
let showTrajectories = true;
const MAX_TRAIL = 800;

const bodies = [];
const uiManager = new UIManager();
const eclipseSystem = new EclipseSystem(scene);
const lagrangeSystem = new LagrangeSystem(scene);

// ── Physics Worker ──
const worker = new Worker(new URL('./physics-worker.js', import.meta.url), { type: 'module' });

const spacecraftSystem = new SpacecraftSystem(scene, worker);

// ── Init Bodies ──
PLANET_DATA.forEach(data => {
    const body = { ...data, pos: { x: data.distance, y: 0, z: 0 }, vel: { ...data.velocity } };

    if (data.isSun) {
        body.mesh = createSun(data);
    } else {
        const { mesh, orbitLine, visualRadius } = createPlanet(data);
        body.mesh = mesh;
        body.orbitLine = orbitLine;
        body.visualRadius = visualRadius;
        if (orbitLine) scene.add(orbitLine);
    }

    // Position in visual space
    const vp = toVisual(body.pos);
    body.mesh.position.set(vp.x, vp.y, vp.z);
    scene.add(body.mesh);

    // Atmosphere for Earth
    if (data.hasAtmosphere) {
        body.atmosphere = createAtmosphere(body.mesh, data, body.visualRadius);
        body.mesh.add(body.atmosphere);
    }

    // Trajectory trail
    body.trajectoryLine = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: data.color, transparent: true, opacity: 0.35 })
    );
    scene.add(body.trajectoryLine);
    body.trailPoints = [];

    bodies.push(body);
});

// ISS (docking target orbiting Earth)
const earth = bodies.find(b => b.name === 'Earth');
const issGroup = createISS(scene);
let issAngle = 0;

// Send initial state to worker
worker.postMessage({
    type: 'init',
    data: {
        bodies: bodies.map(b => ({
            name: b.name,
            mass: b.mass,
            pos: { ...b.pos },
            vel: { ...b.vel },
            isSun: b.isSun || false,
            locked: false,
            J2: b.J2 || 0,
            radius: b.radius || 0
        }))
    }
});

// Decoration
scene.add(createStarfield());
scene.add(createAsteroidBelt());

// ── Worker Message Handler ──
let latestState = null;
worker.onmessage = (e) => {
    if (e.data.type === 'state') {
        latestState = e.data.bodies;
    } else if (e.data.type === 'collision') {
        console.log(`Collision: ${e.data.absorbed} absorbed by ${e.data.absorber}`);
    }
};

// ── UI Wiring ──
const timeSlider = document.getElementById('time-slider');
const timeVal = document.getElementById('time-val');
timeSlider.addEventListener('input', (e) => {
    timeScale = parseFloat(e.target.value);
    timeVal.innerText = timeScale.toFixed(timeScale < 10 ? 1 : 0) + '×';
});

// Follow dropdown
const followSelect = document.getElementById('follow-select');
followSelect.innerHTML = '';
bodies.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b.name;
    opt.innerText = b.name;
    followSelect.appendChild(opt);
});

window.followPlanet = (name) => {
    focusedBody = bodies.find(b => b.name === name);
    cameraMode = (name === 'Free') ? 'free' : 'follow';
};

window.setCameraMode = (mode) => {
    cameraMode = mode;
    if (mode === 'free') {
        controls.enabled = true;
        focusedBody = null;
    }
};

window.toggleTrajectories = () => {
    showTrajectories = !showTrajectories;
    bodies.forEach(b => { if (b.trajectoryLine) b.trajectoryLine.visible = showTrajectories; });
};

window.toggleLagrange = () => lagrangeSystem.toggle();
window.toggleEclipse = () => eclipseSystem.toggle();

window.setUIMode = (mode) => uiManager.setMode(mode);

// Spawn
window.spawnObject = () => {
    const name = document.getElementById('obj-name').value || 'Asteroid';
    const mass = parseFloat(document.getElementById('obj-mass').value) || 1e22;

    const target = controls.target;
    const pos = {
        x: target.x / (logScale(1e6) / 1e6),
        y: target.y / (logScale(1e6) / 1e6),
        z: target.z / (logScale(1e6) / 1e6)
    };

    const newData = {
        name, mass, radius: 3000, color: Math.random() * 0xffffff,
        distance: 0, velocity: { x: 15, y: 0, z: 10 }, type: 'rocky'
    };
    const { mesh, orbitLine, visualRadius } = createPlanet(newData);
    const body = { ...newData, pos, vel: { ...newData.velocity }, mesh, orbitLine, visualRadius };
    body.mesh.position.copy(target);
    scene.add(body.mesh);

    body.trajectoryLine = new THREE.Line(
        new THREE.BufferGeometry(),
        new THREE.LineBasicMaterial({ color: newData.color, transparent: true, opacity: 0.35 })
    );
    scene.add(body.trajectoryLine);
    body.trailPoints = [];
    bodies.push(body);

    worker.postMessage({
        type: 'addBody',
        data: { name, mass, pos, vel: body.vel, radius: 3000 }
    });

    const opt = document.createElement('option');
    opt.value = name;
    opt.innerText = name;
    followSelect.appendChild(opt);
};

// Spacecraft Launch
window.launchSpacecraft = () => {
    if (!earth) return;
    const thrust = parseFloat(document.getElementById('thrust-power').value) || 30;
    spacecraftSystem.launch(earth, {
        thrustVector: { x: 0, y: thrust, z: thrust * 0.3 },
        fuelMass: 50000,
        exhaustVelocity: 4.5, // km/s (solid rocket)
        burnRate: 200, // kg/s
        craftMass: 10000
    });
};

// ── Animation ──
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = clock.getDelta();

    // Send physics step
    const steps = Math.max(1, Math.ceil(timeScale / 50));
    const stepDt = (timeScale * 60) / steps;
    worker.postMessage({ type: 'step', data: { dt: stepDt, steps } });

    // Apply latest state
    if (latestState) {
        latestState.forEach(st => {
            const body = bodies.find(b => b.name === st.id);
            if (!body) return;
            body.pos = st.pos;
            body.vel = st.vel;
            body.mass = st.mass;

            const vp = toVisual(st.pos);
            body.mesh.position.set(vp.x, vp.y, vp.z);

            // Rotation
            if (!body.isSun && body.rotationPeriod) {
                body.mesh.rotation.y += (delta * timeScale * 2 * Math.PI) / Math.abs(body.rotationPeriod);
            }

            // Trajectory
            if (showTrajectories) {
                body.trailPoints.push(new THREE.Vector3(vp.x, vp.y, vp.z));
                if (body.trailPoints.length > MAX_TRAIL) body.trailPoints.shift();
                body.trajectoryLine.geometry.dispose();
                body.trajectoryLine.geometry = new THREE.BufferGeometry().setFromPoints(body.trailPoints);
            }
        });

        // Spacecraft update
        const scState = latestState.find(s => s.id === 'Spacecraft');
        spacecraftSystem.update(scState, earth);
    }

    // ISS orbit around Earth
    if (earth && issGroup) {
        issAngle += delta * timeScale * 0.001;
        const issOrbitR = (earth.visualRadius || 2) * 1.5;
        issGroup.position.set(
            earth.mesh.position.x + Math.cos(issAngle) * issOrbitR,
            earth.mesh.position.y,
            earth.mesh.position.z + Math.sin(issAngle) * issOrbitR
        );
        issGroup.rotation.y = issAngle;
    }

    // Atmosphere update
    const sun = bodies.find(b => b.isSun);
    if (sun && earth && earth.atmosphere) {
        updateAtmosphere(earth.atmosphere, sun.mesh.position);
    }

    // Eclipse
    eclipseSystem.update(sun.mesh.position, bodies);

    // Lagrange
    if (lagrangeSystem.enabled && focusedBody) {
        lagrangeSystem.update(sun, focusedBody);
    }

    // Camera follow
    if (cameraMode === 'follow' && focusedBody) {
        controls.target.lerp(focusedBody.mesh.position, 0.1);
    }

    // HUD
    if (focusedBody) {
        uiManager.updateHUD(focusedBody, sun);
    }

    controls.update();
    composer.render(delta);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

animate();
focusedBody = bodies.find(b => b.name === 'Earth');
uiManager.setMode('scientific');
