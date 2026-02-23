import * as THREE from 'three';
import { G, toVisual } from './constants.js';

/**
 * Lagrange Points Visualization (L1–L5)
 */
export class LagrangeSystem {
    constructor(scene) {
        this.scene = scene;
        this.points = [];
        this.labels = [];
        this.enabled = false;
    }

    toggle() {
        this.enabled = !this.enabled;
        this.points.forEach(p => p.visible = this.enabled);
        this.labels.forEach(l => l.visible = this.enabled);
    }

    update(sunBody, planetBody) {
        // Clean up
        this.points.forEach(p => this.scene.remove(p));
        this.labels.forEach(l => this.scene.remove(l));
        this.points = [];
        this.labels = [];

        if (!this.enabled || !planetBody || planetBody.isSun) return;

        const sunPos = sunBody.mesh.position;
        const planetPos = planetBody.mesh.position;
        const R = sunPos.distanceTo(planetPos);
        if (R === 0) return;

        const M1 = sunBody.mass;
        const M2 = planetBody.mass;
        const mu = M2 / (M1 + M2);

        // Hill sphere radius
        const rH = R * Math.pow(mu / 3, 1 / 3);

        const dir = new THREE.Vector3().subVectors(planetPos, sunPos).normalize();

        // L1: Between sun and planet
        const l1 = planetPos.clone().sub(dir.clone().multiplyScalar(rH));
        // L2: Beyond planet
        const l2 = planetPos.clone().add(dir.clone().multiplyScalar(rH));
        // L3: Opposite side of sun
        const l3 = sunPos.clone().sub(dir.clone().multiplyScalar(R * (1 + 5 * mu / 12)));
        // L4: 60° ahead
        const l4dir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 3);
        const l4 = sunPos.clone().add(l4dir.multiplyScalar(R));
        // L5: 60° behind
        const l5dir = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 3);
        const l5 = sunPos.clone().add(l5dir.multiplyScalar(R));

        const positions = [
            { pos: l1, label: 'L1' },
            { pos: l2, label: 'L2' },
            { pos: l3, label: 'L3' },
            { pos: l4, label: 'L4' },
            { pos: l5, label: 'L5' },
        ];

        positions.forEach(({ pos, label }) => {
            // Diamond marker
            const geo = new THREE.OctahedronGeometry(R * 0.015, 0);
            const mat = new THREE.MeshBasicMaterial({
                color: 0x00ff88,
                transparent: true,
                opacity: 0.6,
                wireframe: true
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.copy(pos);
            mesh.visible = this.enabled;
            this.scene.add(mesh);
            this.points.push(mesh);

            // Text sprite label
            const sprite = this.createLabelSprite(label);
            sprite.position.copy(pos);
            sprite.position.y += R * 0.025;
            sprite.visible = this.enabled;
            this.scene.add(sprite);
            this.labels.push(sprite);
        });
    }

    createLabelSprite(text) {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#00ff88';
        ctx.font = 'bold 32px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(text, 64, 40);

        const tex = new THREE.CanvasTexture(canvas);
        const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
        const sprite = new THREE.Sprite(mat);
        sprite.scale.set(2, 1, 1);
        return sprite;
    }
}
