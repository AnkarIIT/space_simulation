import * as THREE from 'three';

/**
 * Procedural Milky Way Skybox
 */
export function createSkybox() {
    const size = 2048;
    const canvas = document.createElement('canvas');
    canvas.width = size * 2;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Deep space gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, size);
    gradient.addColorStop(0, '#050510');
    gradient.addColorStop(0.3, '#0a0a1a');
    gradient.addColorStop(0.5, '#0d0d25');
    gradient.addColorStop(0.7, '#0a0a1a');
    gradient.addColorStop(1, '#050510');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size * 2, size);

    // Milky Way band (central band of concentrated stars and nebulosity)
    const bandY = size * 0.5;
    const bandHeight = size * 0.15;
    for (let i = 0; i < 5000; i++) {
        const x = Math.random() * size * 2;
        const y = bandY + (Math.random() - 0.5) * bandHeight * (1 + Math.random());
        const r = Math.random() * 3;
        const opacity = Math.random() * 0.4;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(200, 200, 255, ${opacity})`;
        ctx.fill();
    }

    // Nebula clouds in the band
    for (let i = 0; i < 20; i++) {
        const x = Math.random() * size * 2;
        const y = bandY + (Math.random() - 0.5) * bandHeight;
        const r = 30 + Math.random() * 80;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        const hue = Math.random() * 60 + 200; // blue/purple range
        grad.addColorStop(0, `hsla(${hue}, 60%, 40%, 0.08)`);
        grad.addColorStop(1, `hsla(${hue}, 60%, 20%, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Background stars everywhere
    for (let i = 0; i < 3000; i++) {
        const x = Math.random() * size * 2;
        const y = Math.random() * size;
        const brightness = 150 + Math.random() * 105;
        const starSize = Math.random() * 1.5;
        ctx.beginPath();
        ctx.arc(x, y, starSize, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${brightness}, ${brightness}, ${brightness + 20}, ${0.3 + Math.random() * 0.7})`;
        ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;

    return texture;
}
