import * as THREE from 'three';

/**
 * Eclipse Simulation — Umbra/Penumbra detection and visualization
 */

export class EclipseSystem {
    constructor(scene) {
        this.scene = scene;
        this.eclipseCones = [];
        this.enabled = false;
    }

    toggle() {
        this.enabled = !this.enabled;
        this.eclipseCones.forEach(c => this.scene.remove(c));
        this.eclipseCones = [];
    }

    /**
     * Check for eclipse conditions between bodies
     * An eclipse occurs when body C is between body A (light source) and body B (receiver)
     */
    update(sunPos, bodies) {
        // Clean up old cones
        this.eclipseCones.forEach(c => this.scene.remove(c));
        this.eclipseCones = [];

        if (!this.enabled) return;

        for (let i = 0; i < bodies.length; i++) {
            if (bodies[i].isSun) continue;

            const blocker = bodies[i];
            const blockerPos = blocker.mesh.position;
            const blockerRadius = blocker.visualRadius || 1;

            for (let j = 0; j < bodies.length; j++) {
                if (i === j || bodies[j].isSun) continue;

                const receiver = bodies[j];
                const receiverPos = receiver.mesh.position;

                // Check if blocker is between sun and receiver
                const sunToReceiver = new THREE.Vector3().subVectors(receiverPos, sunPos);
                const sunToBlocker = new THREE.Vector3().subVectors(blockerPos, sunPos);

                const projection = sunToBlocker.dot(sunToReceiver.clone().normalize());
                if (projection < 0) continue; // Blocker is behind sun

                const distBlockerToLine = sunToBlocker.clone()
                    .sub(sunToReceiver.clone().normalize().multiplyScalar(projection))
                    .length();

                // Simple eclipse detection: blocker angular size vs separation
                const angularBlocker = blockerRadius / sunToBlocker.length();
                const angularSeparation = distBlockerToLine / sunToBlocker.length();

                if (angularSeparation < angularBlocker * 2) {
                    // Draw shadow cone
                    const coneLength = sunToReceiver.length() - projection;
                    if (coneLength > 0) {
                        const coneGeo = new THREE.ConeGeometry(blockerRadius * 0.5, coneLength, 16, 1, true);
                        const coneMat = new THREE.MeshBasicMaterial({
                            color: 0x000000,
                            transparent: true,
                            opacity: 0.15,
                            side: THREE.DoubleSide,
                            depthWrite: false,
                        });
                        const cone = new THREE.Mesh(coneGeo, coneMat);

                        // Position cone behind blocker, pointing away from sun
                        const dir = sunToReceiver.clone().normalize();
                        cone.position.copy(blockerPos).add(dir.clone().multiplyScalar(coneLength * 0.5));
                        cone.lookAt(receiverPos);
                        cone.rotateX(Math.PI / 2);

                        this.scene.add(cone);
                        this.eclipseCones.push(cone);
                    }
                }
            }
        }
    }
}
