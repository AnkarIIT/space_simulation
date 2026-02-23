import { G } from './constants.js';

/**
 * UI Mode Manager — Scientific, Educational, Free Exploration
 */

export class UIManager {
    constructor() {
        this.mode = 'scientific'; // scientific | educational | free
        this.elements = {};
        this.init();
    }

    init() {
        this.elements = {
            planetName: document.getElementById('planet-name'),
            velocity: document.getElementById('velocity'),
            distance: document.getElementById('distance'),
            escapeVel: document.getElementById('escape-vel'),
            orbitalParams: document.getElementById('orbital-params'),
            description: document.getElementById('description'),
            scientificPanel: document.getElementById('scientific-panel'),
            educationalPanel: document.getElementById('educational-panel'),
        };
    }

    setMode(mode) {
        this.mode = mode;
        const sci = this.elements.scientificPanel;
        const edu = this.elements.educationalPanel;

        if (sci) sci.style.display = (mode === 'scientific') ? 'block' : 'none';
        if (edu) edu.style.display = (mode === 'educational') ? 'block' : 'none';

        // Update active button styles
        document.querySelectorAll('.mode-btn').forEach(btn => {
            btn.classList.remove('active-mode');
            if (btn.dataset.mode === mode) btn.classList.add('active-mode');
        });
    }

    updateHUD(body, sunBody) {
        if (!body) return;

        const vel = Math.sqrt(body.vel.x ** 2 + body.vel.y ** 2 + body.vel.z ** 2);
        const distToSun = Math.sqrt(body.pos.x ** 2 + body.pos.y ** 2 + body.pos.z ** 2);

        // Always visible
        if (this.elements.planetName) this.elements.planetName.innerText = body.name;
        if (this.elements.velocity) this.elements.velocity.innerText = vel.toFixed(2);
        if (this.elements.distance) this.elements.distance.innerText = (distToSun / 1e6).toFixed(2);

        // Escape velocity
        if (this.elements.escapeVel && sunBody) {
            const vEsc = Math.sqrt((2 * G * sunBody.mass) / (distToSun || 1));
            this.elements.escapeVel.innerText = vEsc.toFixed(2);
        }

        // Scientific mode: orbital elements
        if (this.mode === 'scientific' && this.elements.orbitalParams && body.semiMajorAxis) {
            const params = `
                a = ${(body.semiMajorAxis / 1e6).toFixed(1)} Mkm
                e = ${(body.eccentricity || 0).toFixed(4)}
                i = ${(body.inclination || 0).toFixed(2)}°
                v = ${vel.toFixed(2)} km/s
                E = ${this.orbitalEnergy(body, sunBody).toExponential(2)} J/kg
            `;
            this.elements.orbitalParams.innerText = params.trim();
        }

        // Educational mode: description
        if (this.mode === 'educational' && this.elements.description) {
            this.elements.description.innerText = body.description || '';
        }
    }

    orbitalEnergy(body, sunBody) {
        if (!sunBody) return 0;
        const v2 = body.vel.x ** 2 + body.vel.y ** 2 + body.vel.z ** 2;
        const r = Math.sqrt(body.pos.x ** 2 + body.pos.y ** 2 + body.pos.z ** 2) || 1;
        return 0.5 * v2 - G * sunBody.mass / r; // Specific orbital energy
    }
}
