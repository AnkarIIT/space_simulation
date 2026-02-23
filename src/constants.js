/**
 * Physical Constants and Planet Data — Cinematic Edition
 * Units: Distance in km, Mass in kg, Time in seconds
 */

export const G = 6.67430e-20; // km^3 kg^-1 s^-2

// Logarithmic scaling for visualization: d_visual = log10(d_km + 1) * k
export const LOG_SCALE_FACTOR = 30;
export const PLANET_VISUAL_SCALE = 0.008; // Planets scaled up for visibility

export const PLANET_DATA = [
    {
        name: "Sun",
        mass: 1.989e30,
        radius: 696340,
        color: 0xffffff,
        emissive: 0xffcc00,
        distance: 0,
        velocity: { x: 0, y: 0, z: 0 },
        axialTilt: 7.25, // degrees
        rotationPeriod: 25.05 * 86400, // seconds (sidereal)
        isSun: true,
        type: 'star'
    },
    {
        name: "Mercury",
        mass: 3.3011e23,
        radius: 2439.7,
        color: 0xb0b0b0,
        distance: 57.9e6,
        velocity: { x: 0, y: 0, z: 47.36 },
        axialTilt: 0.034,
        rotationPeriod: 58.646 * 86400,
        eccentricity: 0.2056,
        semiMajorAxis: 57.91e6,
        inclination: 7.0,
        type: 'rocky',
        description: "The smallest planet, heavily cratered and close to the Sun."
    },
    {
        name: "Venus",
        mass: 4.8675e24,
        radius: 6051.8,
        color: 0xe8c87a,
        distance: 108.2e6,
        velocity: { x: 0, y: 0, z: 35.02 },
        axialTilt: 177.4, // Retrograde rotation
        rotationPeriod: -243.025 * 86400,
        eccentricity: 0.0067,
        semiMajorAxis: 108.21e6,
        inclination: 3.4,
        type: 'rocky',
        description: "Earth's twin in size, with a thick toxic atmosphere and extreme heat."
    },
    {
        name: "Earth",
        mass: 5.9723e24,
        radius: 6371,
        color: 0x2244cc,
        distance: 149.6e6,
        velocity: { x: 0, y: 0, z: 29.78 },
        axialTilt: 23.44,
        rotationPeriod: 86164.1, // sidereal day
        eccentricity: 0.0167,
        semiMajorAxis: 149.598e6,
        inclination: 0.0,
        hasAtmosphere: true,
        atmosphereColor: 0x4488ff,
        type: 'rocky',
        description: "Our home planet, the only known world with liquid water and life."
    },
    {
        name: "Mars",
        mass: 6.4171e23,
        radius: 3389.5,
        color: 0xd44b2a,
        distance: 227.9e6,
        velocity: { x: 0, y: 0, z: 24.07 },
        axialTilt: 25.19,
        rotationPeriod: 88775.2,
        eccentricity: 0.0934,
        semiMajorAxis: 227.92e6,
        inclination: 1.85,
        type: 'rocky',
        description: "The Red Planet, with the tallest volcano and deepest canyon in the solar system."
    },
    {
        name: "Jupiter",
        mass: 1.8982e27,
        radius: 69911,
        color: 0xd4a574,
        distance: 778.6e6,
        velocity: { x: 0, y: 0, z: 13.07 },
        axialTilt: 3.13,
        rotationPeriod: 35730,
        eccentricity: 0.0489,
        semiMajorAxis: 778.57e6,
        inclination: 1.3,
        J2: 0.01475, // Oblateness for perturbation
        type: 'gas',
        description: "The largest planet, a gas giant with the Great Red Spot storm."
    },
    {
        name: "Saturn",
        mass: 5.6834e26,
        radius: 58232,
        color: 0xe8d5a3,
        distance: 1433.5e6,
        velocity: { x: 0, y: 0, z: 9.68 },
        axialTilt: 26.73,
        rotationPeriod: 38018,
        eccentricity: 0.0565,
        semiMajorAxis: 1433.53e6,
        inclination: 2.49,
        J2: 0.01629,
        hasRings: true,
        ringInner: 74500,
        ringOuter: 140220,
        type: 'gas',
        description: "Famous for its stunning ring system made of ice and rock particles."
    },
    {
        name: "Uranus",
        mass: 8.6810e25,
        radius: 25362,
        color: 0x9dd1d4,
        distance: 2872.5e6,
        velocity: { x: 0, y: 0, z: 6.80 },
        axialTilt: 97.77, // Extreme tilt
        rotationPeriod: -62064, // Retrograde
        eccentricity: 0.0457,
        semiMajorAxis: 2872.46e6,
        inclination: 0.77,
        type: 'ice',
        description: "An ice giant that rotates on its side, with faint rings."
    },
    {
        name: "Neptune",
        mass: 1.0241e26,
        radius: 24622,
        color: 0x3355dd,
        distance: 4495.1e6,
        velocity: { x: 0, y: 0, z: 5.43 },
        axialTilt: 28.32,
        rotationPeriod: 57996,
        eccentricity: 0.0113,
        semiMajorAxis: 4495.06e6,
        inclination: 1.77,
        type: 'ice',
        description: "The windiest planet, with supersonic storms and a vivid blue color."
    }
];

// ISS data for docking target
export const ISS_DATA = {
    name: "ISS",
    mass: 420000,
    altitude: 408, // km above Earth
    orbitalVelocity: 7.66, // km/s
    radius: 0.05 // visual
};

/**
 * Convert real km distance to visual logarithmic scale
 */
export function logScale(km) {
    if (km === 0) return 0;
    return Math.log10(Math.abs(km) + 1) * LOG_SCALE_FACTOR * Math.sign(km);
}

/**
 * Convert 3D position (km) to visual position
 */
export function toVisual(pos) {
    const d = Math.sqrt(pos.x * pos.x + pos.y * pos.y + pos.z * pos.z);
    if (d === 0) return { x: 0, y: 0, z: 0 };
    const vd = logScale(d);
    const scale = vd / d;
    return { x: pos.x * scale, y: pos.y * scale, z: pos.z * scale };
}
