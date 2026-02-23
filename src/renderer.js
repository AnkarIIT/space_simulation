import * as THREE from 'three';
import { EffectComposer, RenderPass, BloomEffect, EffectPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';

/**
 * HDR Rendering Pipeline with Bloom and Dynamic Exposure
 */
export function createRenderer(canvas) {
    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        antialias: true,
        powerPreference: "high-performance",
        stencil: false,
        depth: true,
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    return renderer;
}

export function createPostProcessing(renderer, scene, camera) {
    const composer = new EffectComposer(renderer, {
        frameBufferType: THREE.HalfFloatType
    });

    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    // Bloom for Sun corona and star glow
    const bloom = new BloomEffect({
        intensity: 1.5,
        luminanceThreshold: 0.6,
        luminanceSmoothing: 0.3,
        mipmapBlur: true,
    });

    // Tone mapping
    const toneMapping = new ToneMappingEffect({
        mode: ToneMappingMode.ACES_FILMIC,
    });

    const effectPass = new EffectPass(camera, bloom, toneMapping);
    composer.addPass(effectPass);

    return { composer, bloom, toneMapping };
}
