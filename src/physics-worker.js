/**
 * Physics Web Worker — N-body RK4 + Rocket Thrust
 * Runs off main thread for performance.
 */

const G_DEFAULT = 6.67430e-20; // km^3 kg^-1 s^-2
let G = G_DEFAULT;
let bodies = [];

self.onmessage = function (e) {
    const { type, data } = e.data;

    switch (type) {
        case 'init':
            bodies = data.bodies.map(b => ({
                id: b.name,
                mass: b.mass,
                pos: { ...b.pos },
                vel: { ...b.vel },
                locked: b.locked || false,
                isSun: b.isSun || false,
                thrust: null, // { fx, fy, fz, fuelMass, exhaustVelocity, burnRate }
                J2: b.J2 || 0,
                radius: b.radius || 0
            }));
            break;

        case 'setG':
            G = data.value;
            break;

        case 'addBody':
            bodies.push({
                id: data.name,
                mass: data.mass,
                pos: { ...data.pos },
                vel: { ...data.vel },
                locked: false,
                isSun: false,
                thrust: data.thrust || null,
                J2: 0,
                radius: data.radius || 0
            });
            break;

        case 'removeBody':
            bodies = bodies.filter(b => b.id !== data.id);
            break;

        case 'setThrust':
            const thrustBody = bodies.find(b => b.id === data.id);
            if (thrustBody) {
                thrustBody.thrust = data.thrust;
            }
            break;

        case 'step':
            const dt = data.dt;
            const steps = data.steps || 1;
            for (let s = 0; s < steps; s++) {
                rk4Step(dt);
                applyThrust(dt);
                checkCollisions();
            }
            // Send back updated state
            self.postMessage({
                type: 'state',
                bodies: bodies.map(b => ({
                    id: b.id,
                    mass: b.mass,
                    pos: { ...b.pos },
                    vel: { ...b.vel },
                    thrust: b.thrust
                }))
            });
            break;
    }
};

function computeAccelerations(state) {
    const accs = state.map(() => ({ x: 0, y: 0, z: 0 }));

    for (let i = 0; i < state.length; i++) {
        for (let j = i + 1; j < state.length; j++) {
            const b1 = state[i];
            const b2 = state[j];

            const dx = b2.pos.x - b1.pos.x;
            const dy = b2.pos.y - b1.pos.y;
            const dz = b2.pos.z - b1.pos.z;

            const distSq = dx * dx + dy * dy + dz * dz + 1e-6;
            const dist = Math.sqrt(distSq);

            let forceMag = (G * b1.mass * b2.mass) / distSq;

            // J2 oblateness perturbation (for gas giants)
            if (b1.J2 && b1.J2 > 0) {
                const R = b1.radius;
                const r = dist;
                const cosTheta = dy / r;
                const j2Term = 1 + 1.5 * b1.J2 * (R * R / (r * r)) * (1 - 5 * cosTheta * cosTheta);
                forceMag *= j2Term;
            }
            if (b2.J2 && b2.J2 > 0) {
                const R = b2.radius;
                const r = dist;
                const cosTheta = dy / r;
                const j2Term = 1 + 1.5 * b2.J2 * (R * R / (r * r)) * (1 - 5 * cosTheta * cosTheta);
                forceMag *= j2Term;
            }

            const invDist = 1 / dist;
            const fx = forceMag * dx * invDist;
            const fy = forceMag * dy * invDist;
            const fz = forceMag * dz * invDist;

            accs[i].x += fx / b1.mass;
            accs[i].y += fy / b1.mass;
            accs[i].z += fz / b1.mass;

            accs[j].x -= fx / b2.mass;
            accs[j].y -= fy / b2.mass;
            accs[j].z -= fz / b2.mass;
        }
    }
    return accs;
}

function rk4Step(dt) {
    const state = bodies.map(b => ({
        pos: { ...b.pos },
        vel: { ...b.vel },
        mass: b.mass,
        J2: b.J2,
        radius: b.radius
    }));

    const a1 = computeAccelerations(state);
    const k1p = state.map(s => ({ ...s.vel }));

    const s2 = state.map((s, i) => ({
        pos: { x: s.pos.x + k1p[i].x * dt * 0.5, y: s.pos.y + k1p[i].y * dt * 0.5, z: s.pos.z + k1p[i].z * dt * 0.5 },
        vel: { x: s.vel.x + a1[i].x * dt * 0.5, y: s.vel.y + a1[i].y * dt * 0.5, z: s.vel.z + a1[i].z * dt * 0.5 },
        mass: s.mass, J2: s.J2, radius: s.radius
    }));
    const a2 = computeAccelerations(s2);
    const k2p = s2.map(s => ({ ...s.vel }));

    const s3 = state.map((s, i) => ({
        pos: { x: s.pos.x + k2p[i].x * dt * 0.5, y: s.pos.y + k2p[i].y * dt * 0.5, z: s.pos.z + k2p[i].z * dt * 0.5 },
        vel: { x: s.vel.x + a2[i].x * dt * 0.5, y: s.vel.y + a2[i].y * dt * 0.5, z: s.vel.z + a2[i].z * dt * 0.5 },
        mass: s.mass, J2: s.J2, radius: s.radius
    }));
    const a3 = computeAccelerations(s3);
    const k3p = s3.map(s => ({ ...s.vel }));

    const s4 = state.map((s, i) => ({
        pos: { x: s.pos.x + k3p[i].x * dt, y: s.pos.y + k3p[i].y * dt, z: s.pos.z + k3p[i].z * dt },
        vel: { x: s.vel.x + a3[i].x * dt, y: s.vel.y + a3[i].y * dt, z: s.vel.z + a3[i].z * dt },
        mass: s.mass, J2: s.J2, radius: s.radius
    }));
    const a4 = computeAccelerations(s4);
    const k4p = s4.map(s => ({ ...s.vel }));

    bodies.forEach((body, i) => {
        if (body.locked) return;

        body.vel.x += (dt / 6) * (a1[i].x + 2 * a2[i].x + 2 * a3[i].x + a4[i].x);
        body.vel.y += (dt / 6) * (a1[i].y + 2 * a2[i].y + 2 * a3[i].y + a4[i].y);
        body.vel.z += (dt / 6) * (a1[i].z + 2 * a2[i].z + 2 * a3[i].z + a4[i].z);

        body.pos.x += (dt / 6) * (k1p[i].x + 2 * k2p[i].x + 2 * k3p[i].x + k4p[i].x);
        body.pos.y += (dt / 6) * (k1p[i].y + 2 * k2p[i].y + 2 * k3p[i].y + k4p[i].y);
        body.pos.z += (dt / 6) * (k1p[i].z + 2 * k2p[i].z + 2 * k3p[i].z + k4p[i].z);
    });
}

/**
 * Rocket thrust with Tsiolkovsky equation
 * dm/dt = -burnRate, F = exhaustVelocity * burnRate
 */
function applyThrust(dt) {
    bodies.forEach(body => {
        if (!body.thrust) return;
        const t = body.thrust;

        if (t.fuelMass <= 0) {
            body.thrust = null;
            return;
        }

        const fuelBurned = Math.min(t.burnRate * dt, t.fuelMass);
        t.fuelMass -= fuelBurned;
        body.mass -= fuelBurned;

        // Thrust acceleration = (exhaustVelocity * burnRate) / currentMass
        const thrustMag = (t.exhaustVelocity * t.burnRate) / body.mass;

        // Apply in thrust direction
        const dirLen = Math.sqrt(t.dx * t.dx + t.dy * t.dy + t.dz * t.dz) || 1;
        body.vel.x += (t.dx / dirLen) * thrustMag * dt;
        body.vel.y += (t.dy / dirLen) * thrustMag * dt;
        body.vel.z += (t.dz / dirLen) * thrustMag * dt;
    });
}

function checkCollisions() {
    const toRemove = new Set();
    for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
            if (toRemove.has(i) || toRemove.has(j)) continue;
            const b1 = bodies[i];
            const b2 = bodies[j];
            const dx = b2.pos.x - b1.pos.x;
            const dy = b2.pos.y - b1.pos.y;
            const dz = b2.pos.z - b1.pos.z;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

            if (dist < (b1.radius + b2.radius) * 0.5) {
                // Merge: larger absorbs smaller
                if (b1.mass >= b2.mass) {
                    b1.mass += b2.mass;
                    toRemove.add(j);
                    self.postMessage({ type: 'collision', absorbed: b2.id, absorber: b1.id });
                } else {
                    b2.mass += b1.mass;
                    toRemove.add(i);
                    self.postMessage({ type: 'collision', absorbed: b1.id, absorber: b2.id });
                }
            }
        }
    }
    if (toRemove.size > 0) {
        bodies = bodies.filter((_, idx) => !toRemove.has(idx));
    }
}
