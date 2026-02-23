import { G } from './constants.js';

export class PhysicsEngine {
    constructor(bodies) {
        this.bodies = bodies;
        this.G = G;
    }

    setG(value) {
        this.G = value;
    }

    /**
     * N-Body acceleration calculation
     * All bodies influence each other.
     */
    computeAccelerations(state) {
        const accs = state.map(() => ({ x: 0, y: 0, z: 0 }));

        for (let i = 0; i < state.length; i++) {
            for (let j = i + 1; j < state.length; j++) {
                const b1 = state[i];
                const b2 = state[j];

                const dx = b2.pos.x - b1.pos.x;
                const dy = b2.pos.y - b1.pos.y;
                const dz = b2.pos.z - b1.pos.z;

                const distSq = dx * dx + dy * dy + dz * dz + 1e-9; // Softening factor to prevent singularity
                const dist = Math.sqrt(distSq);

                const forceMag = (this.G * b1.mass * b2.mass) / distSq;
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

    /**
     * Runge-Kutta 4th Order Integrator
     */
    update(dt) {
        const state = this.bodies.map(b => ({
            pos: { ...b.pos },
            vel: { ...b.vel },
            mass: b.mass
        }));

        // k1
        const a1 = this.computeAccelerations(state);
        const k1v = a1;
        const k1p = state.map(s => ({ ...s.vel }));

        // k2
        const state2 = state.map((s, i) => ({
            pos: { x: s.pos.x + k1p[i].x * dt * 0.5, y: s.pos.y + k1p[i].y * dt * 0.5, z: s.pos.z + k1p[i].z * dt * 0.5 },
            vel: { x: s.vel.x + k1v[i].x * dt * 0.5, y: s.vel.y + k1v[i].y * dt * 0.5, z: s.vel.z + k1v[i].z * dt * 0.5 },
            mass: s.mass
        }));
        const a2 = this.computeAccelerations(state2);
        const k2v = a2;
        const k2p = state2.map(s => ({ ...s.vel }));

        // k3
        const state3 = state.map((s, i) => ({
            pos: { x: s.pos.x + k2p[i].x * dt * 0.5, y: s.pos.y + k2p[i].y * dt * 0.5, z: s.pos.z + k2p[i].z * dt * 0.5 },
            vel: { x: s.vel.x + k2v[i].x * dt * 0.5, y: s.vel.y + k2v[i].y * dt * 0.5, z: s.vel.z + k2v[i].z * dt * 0.5 },
            mass: s.mass
        }));
        const a3 = this.computeAccelerations(state3);
        const k3v = a3;
        const k3p = state3.map(s => ({ ...s.vel }));

        // k4
        const state4 = state.map((s, i) => ({
            pos: { x: s.pos.x + k3p[i].x * dt, y: s.pos.y + k3p[i].y * dt, z: s.pos.z + k3p[i].z * dt },
            vel: { x: s.vel.x + k3v[i].x * dt, y: s.vel.y + k3v[i].y * dt, z: s.vel.z + k3v[i].z * dt },
            mass: s.mass
        }));
        const a4 = this.computeAccelerations(state4);
        const k4v = a4;
        const k4p = state4.map(s => ({ ...s.vel }));

        // Final integration
        this.bodies.forEach((body, i) => {
            if (body.locked) return;

            body.vel.x += (dt / 6) * (k1v[i].x + 2 * k2v[i].x + 2 * k3v[i].x + k4v[i].x);
            body.vel.y += (dt / 6) * (k1v[i].y + 2 * k2v[i].y + 2 * k3v[i].y + k4v[i].y);
            body.vel.z += (dt / 6) * (k1v[i].z + 2 * k2v[i].z + 2 * k3v[i].z + k4v[i].z);

            body.pos.x += (dt / 6) * (k1p[i].x + 2 * k2p[i].x + 2 * k3p[i].x + k4p[i].x);
            body.pos.y += (dt / 6) * (k1p[i].y + 2 * k2p[i].y + 2 * k3p[i].y + k4p[i].y);
            body.pos.z += (dt / 6) * (k1p[i].z + 2 * k2p[i].z + 2 * k3p[i].z + k4p[i].z);
        });
    }
}
