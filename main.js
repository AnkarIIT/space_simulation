import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { PLANET_DATA, DISTANCE_SCALE, RADIUS_SCALE, G } from './constants.js';
import { PhysicsEngine } from './physics.js';
import { createSun, createPlanet, createStarfield, createAsteroidBelt } from './components.js';

// --- Scene Setup ---
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 20000);
const renderer = new THREE.WebGLRenderer({
    canvas: document.querySelector('#bg'),
    antialias: true,
    powerPreference: "high-performance"
});

renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ReinhardToneMapping;

camera.position.set(0, 200 * DISTANCE_SCALE, 500 * DISTANCE_SCALE);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// --- Lighting ---
const ambientLight = new THREE.AmbientLight(0x404040, 0.5); // Soft ambient space light
scene.add(ambientLight);

// --- Simulation State ---
let timeScale = 1;
const DT = 1800; // 30 min steps for RK4 stability
let cameraMode = 'free';
let focusedPlanet = null;
let showTrajectories = true;
let showLagrange = false;
const lagrangePoints = [];
const MAX_TRAJECTORY_POINTS = 500;

// --- Bodies Initialization ---
let bodies = [];
const sunData = PLANET_DATA.find(d => d.isSun);
const planetsData = PLANET_DATA.filter(d => !d.isSun);

function initBody(data) {
    // Position in REAL km (physics space), NOT visual space
    const pos = { x: data.distance, y: 0, z: 0 };
    const body = {
        ...data,
        pos: { ...pos },
        vel: { ...data.velocity },
        acc: { x: 0, y: 0, z: 0 },
        locked: false
    };

    if (data.isSun) {
        body.mesh = createSun(data);
    } else {
        const { mesh, orbitLine } = createPlanet(data);
        body.mesh = mesh;
        body.orbitLine = orbitLine;
        scene.add(orbitLine);
    }

    // Set visual position from physics position
    body.mesh.position.set(pos.x * DISTANCE_SCALE, pos.y * DISTANCE_SCALE, pos.z * DISTANCE_SCALE);
    scene.add(body.mesh);

    // Trajectory Ghost line
    const trajGeo = new THREE.BufferGeometry();
    const trajMat = new THREE.LineBasicMaterial({ color: data.color, transparent: true, opacity: 0.4 });
    body.trajectoryLine = new THREE.Line(trajGeo, trajMat);
    scene.add(body.trajectoryLine);
    body.trajectoryPoints = [];

    return body;
}

bodies = PLANET_DATA.map(data => initBody(data));
const physics = new PhysicsEngine(bodies);

// Decor
scene.add(createStarfield());
scene.add(createAsteroidBelt());

// --- UI Interaction ---
const timeSlider = document.getElementById('time-slider');
const timeVal = document.getElementById('time-val');
timeSlider.oninput = (e) => {
    timeScale = parseFloat(e.target.value);
    timeVal.innerText = timeScale.toFixed(1) + 'x';
};

window.setCameraMode = (mode) => {
    cameraMode = mode;
    if (mode === 'free') controls.enabled = true;
};

window.toggleTrajectories = () => {
    showTrajectories = !showTrajectories;
    bodies.forEach(b => b.trajectoryLine.visible = showTrajectories);
};

window.toggleLagrange = () => {
    showLagrange = !showLagrange;
    lagrangePoints.forEach(p => p.visible = showLagrange);
};

function updateLagrangePoints(selectedPlanet) {
    // Clear old points
    lagrangePoints.forEach(p => scene.remove(p));
    lagrangePoints.length = 0;

    if (!selectedPlanet || selectedPlanet.isSun) return;

    const sun = bodies.find(b => b.isSun);
    const M1 = sun.mass;
    const M2 = selectedPlanet.mass;
    const R = selectedPlanet.mesh.position.distanceTo(sun.mesh.position);

    // Simplistic L1-L5 calculation
    const r = R * Math.pow(M2 / (3 * M1), 1 / 3);

    const dir = new THREE.Vector3().subVectors(selectedPlanet.mesh.position, sun.mesh.position).normalize();
    const perp = new THREE.Vector3(-dir.z, 0, dir.x);

    // L1 (between)
    const l1Pos = selectedPlanet.mesh.position.clone().sub(dir.clone().multiplyScalar(r));
    // L2 (beyond)
    const l2Pos = selectedPlanet.mesh.position.clone().add(dir.clone().multiplyScalar(r));
    // L3 (opposite)
    const l3Pos = sun.mesh.position.clone().sub(dir.clone().multiplyScalar(R));
    // L4 (+60 deg)
    const l4Pos = sun.mesh.position.clone().add(dir.clone().multiplyScalar(R).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 3));
    // L5 (-60 deg)
    const l5Pos = sun.mesh.position.clone().add(dir.clone().multiplyScalar(R).applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 3));

    const points = [l1Pos, l2Pos, l3Pos, l4Pos, l5Pos];
    points.forEach((pos, i) => {
        const geo = new THREE.SphereGeometry(R * 0.02, 16, 16);
        const mat = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.5 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        mesh.visible = showLagrange;
        scene.add(mesh);
        lagrangePoints.push(mesh);
    });
}

const followSelect = document.getElementById('follow-select');
// Clear existing options and rebuild to avoid duplicates
followSelect.innerHTML = '';
bodies.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b.name;
    opt.innerText = b.name;
    followSelect.appendChild(opt);
});

window.followPlanet = (name) => {
    focusedPlanet = bodies.find(b => b.name === name);
    cameraMode = 'follow';
};

window.spawnObject = () => {
    const name = document.getElementById('obj-name').value || "Asteroid";
    const mass = parseFloat(document.getElementById('obj-mass').value) || 1e20;

    // Spawn near the focused planet, or near the camera target converted back to physics km
    const target = controls.target;
    const spawnDist = target.length() / DISTANCE_SCALE; // Convert visual back to km
    const newBodyData = {
        name: name,
        mass: mass,
        radius: 2000, // Fixed small radius for custom objects
        color: Math.random() * 0xffffff,
        distance: spawnDist,
        velocity: { x: 15, y: 0, z: 10 }, // Default orbital nudge
        isSun: false
    };

    const newBody = initBody(newBodyData);
    // Override position to match camera target in physics space
    newBody.pos = { x: target.x / DISTANCE_SCALE, y: target.y / DISTANCE_SCALE, z: target.z / DISTANCE_SCALE };
    bodies.push(newBody);

    // Add to dropdown
    const opt = document.createElement('option');
    opt.value = name;
    opt.innerText = name;
    followSelect.appendChild(opt);
};

function updateHUD() {
    if (focusedPlanet) {
        document.getElementById('planet-name').innerText = focusedPlanet.name;
        const vel = Math.sqrt(focusedPlanet.vel.x ** 2 + focusedPlanet.vel.y ** 2 + focusedPlanet.vel.z ** 2);
        document.getElementById('velocity').innerText = vel.toFixed(2);

        const distToSun = Math.sqrt(focusedPlanet.pos.x ** 2 + focusedPlanet.pos.y ** 2 + focusedPlanet.pos.z ** 2);
        document.getElementById('distance').innerText = (distToSun / 1e6).toFixed(2);

        // Escape Velocity V_esc = sqrt(2GM / r)
        const sunMass = bodies.find(b => b.isSun).mass;
        const vEsc = Math.sqrt((2 * G * sunMass) / distToSun);
        document.getElementById('escape-vel').innerText = vEsc.toFixed(2);
    }
}

// --- Animation Loop ---
function animate() {
    requestAnimationFrame(animate);

    // Physics step
    // We run multiple physics steps per frame based on timeScale
    const steps = Math.ceil(timeScale / 10) || 1;
    const stepDt = (timeScale * 60) / steps; // Scaling time for visual flow

    for (let i = 0; i < steps; i++) {
        physics.update(stepDt);
    }

    // Update meshes and Trajectories
    bodies.forEach(body => {
        const visualPos = new THREE.Vector3(
            body.pos.x * DISTANCE_SCALE,
            body.pos.y * DISTANCE_SCALE,
            body.pos.z * DISTANCE_SCALE
        );
        body.mesh.position.copy(visualPos);

        if (!body.isSun) body.mesh.rotation.y += 0.005;

        // Trajectory History
        if (showTrajectories) {
            body.trajectoryPoints.push(visualPos.clone());
            if (body.trajectoryPoints.length > MAX_TRAJECTORY_POINTS) {
                body.trajectoryPoints.shift();
            }
            body.trajectoryLine.geometry.setFromPoints(body.trajectoryPoints);
        }

        // Collision detection (very basic)
        bodies.forEach(other => {
            if (body === other) return;
            const dist = body.mesh.position.distanceTo(other.mesh.position);
            const minBound = (body.radius + other.radius) * RADIUS_SCALE;
            if (dist < minBound) {
                // Simplistic merger or bounce
                if (body.mass > other.mass) {
                    body.mass += other.mass;
                    scene.remove(other.mesh);
                    scene.remove(other.trajectoryLine);
                    if (other.orbitLine) scene.remove(other.orbitLine);
                    bodies = bodies.filter(b => b !== other);
                }
            }
        });
    });

    // Camera follow logic
    if (cameraMode === 'follow' && focusedPlanet) {
        const targetPos = new THREE.Vector3(
            focusedPlanet.pos.x * DISTANCE_SCALE,
            focusedPlanet.pos.y * DISTANCE_SCALE,
            focusedPlanet.pos.z * DISTANCE_SCALE
        );
        controls.target.lerp(targetPos, 0.2);
    }

    if (showLagrange && focusedPlanet) {
        updateLagrangePoints(focusedPlanet);
    }

    controls.update();
    updateHUD();
    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
focusedPlanet = bodies[0];
updateHUD();
