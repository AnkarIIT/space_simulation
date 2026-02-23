/**
 * Physical Constants and Planet Data
 * Units: 
 * Distance: Kilometers (km) or Astronomical Units (AU)
 * Mass: Kilograms (kg)
 * Time: Seconds (s)
 * G: gravitational constant
 */

export const G = 6.67430e-20; // km^3 kg^-1 s^-2

// Scale factors for visualization (not physics accuracy)
export const DISTANCE_SCALE = 1e-6; // 1M km = 1 unit
export const RADIUS_SCALE = 0.0005; // Scale up planets for visibility

export const PLANET_DATA = [
    {
        name: "Sun",
        mass: 1.989e30,
        radius: 696340,
        color: 0xffcc00,
        distance: 0,
        velocity: { x: 0, y: 0, z: 0 },
        isSun: true
    },
    {
        name: "Mercury",
        mass: 3.3011e23,
        radius: 2439.7,
        color: 0xaaaaaa,
        distance: 57.9e6, // km
        velocity: { x: 0, y: 0, z: 47.36 }, // km/s
    },
    {
        name: "Venus",
        mass: 4.8675e24,
        radius: 6051.8,
        color: 0xe3bb76,
        distance: 108.2e6,
        velocity: { x: 0, y: 0, z: 35.02 },
    },
    {
        name: "Earth",
        mass: 5.9723e24,
        radius: 6371,
        color: 0x2233ff,
        distance: 149.6e6,
        velocity: { x: 0, y: 0, z: 29.78 },
    },
    {
        name: "Mars",
        mass: 6.4171e23,
        radius: 3389.5,
        color: 0xff5533,
        distance: 227.9e6,
        velocity: { x: 0, y: 0, z: 24.07 },
    },
    {
        name: "Jupiter",
        mass: 1.8982e27,
        radius: 69911,
        color: 0xffa500,
        distance: 778.6e6,
        velocity: { x: 0, y: 0, z: 13.07 },
    },
    {
        name: "Saturn",
        mass: 5.6834e26,
        radius: 58232,
        color: 0xf4a460,
        distance: 1433.5e6,
        velocity: { x: 0, y: 0, z: 9.68 },
    },
    {
        name: "Uranus",
        mass: 8.6810e25,
        radius: 25362,
        color: 0xadd8e6,
        distance: 2872.5e6,
        velocity: { x: 0, y: 0, z: 6.80 },
    },
    {
        name: "Neptune",
        mass: 1.0241e26,
        radius: 24622,
        color: 0x00008b,
        distance: 4495.1e6,
        velocity: { x: 0, y: 0, z: 5.43 },
    }
];
