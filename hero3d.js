// Hero 3D scene: one big matte star on the right.
// It turns toward the cursor, spins slowly, and gives a quick spin when touched.
// A preview image of its first frame (one per theme) shows instantly; the live scene fades in
// over it once the model and every shader are ready.
import * as THREE from 'three';
import { makeRenderer, studio, loadShape, inkMaterial, addSoftLights } from './chrome3d.js';

const hero = document.querySelector('.hero');
const canvas = document.querySelector('.hero-3d');
const area = document.querySelector('.hero-star');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const posterMode = new URLSearchParams(location.search).has('poster');   // freeze the first frame

// Let the preview reach the screen before any heavy work: a busy main thread
// can't paint the picture it already has.
const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const poster = [...document.querySelectorAll('.star-poster')].find(i => getComputedStyle(i).display !== 'none');
if (!posterMode && poster) {
    await (poster.complete ? Promise.resolve() : new Promise(r => { poster.onload = poster.onerror = r; }));
    try { await poster.decode(); } catch (e) { /* carry on */ }
    await nextFrame();
}

let renderer;
try {
    renderer = makeRenderer(canvas);
} catch (e) {
    canvas.remove();          // no WebGL: the preview image stays
    throw e;
}

const scene = new THREE.Scene();
// a long lens from far away, like a product shot
const camera = new THREE.PerspectiveCamera(12, 1, 1, 100);
camera.position.set(0, 0, 24);
scene.environment = studio(renderer);
addSoftLights(scene);

// matte ink: black on the light page, off-white on the dark one
const material = inkMaterial();
addEventListener('ink:change', () => { if (!running) frame(); });

let star = null;
const view = { w: 1, h: 1, unitsPerPx: 1 };
const toWorld = (px, py) => new THREE.Vector3((px - view.w / 2) * view.unitsPerPx, (view.h / 2 - py) * view.unitsPerPx, 0);
let home = new THREE.Vector3(), size = 1;

function layout() {
    const r = hero.getBoundingClientRect();
    view.w = r.width; view.h = r.height;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    view.unitsPerPx = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z / r.height;
    // the stage is a square; the star (and its preview) fill it the same way at any size
    const a = area.getBoundingClientRect();
    size = a.width * 0.92 * view.unitsPerPx;
    home = toWorld(a.left - r.left + a.width / 2, a.top - r.top + a.height / 2);
    if (star) star.scale.setScalar(size);
}

/* ---------- pointer ---------- */
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', e => {
    if (posterMode) return;
    const a = area.getBoundingClientRect();
    pointer.tx = THREE.MathUtils.clamp((e.clientX - (a.left + a.width / 2)) / (innerWidth / 2), -1, 1);
    pointer.ty = THREE.MathUtils.clamp((e.clientY - (a.top + a.height / 2)) / (innerHeight / 2), -1, 1);
}, { passive: true });
addEventListener('deviceorientation', e => {
    if (e.gamma == null || posterMode) return;
    pointer.tx = THREE.MathUtils.clamp(e.gamma / 30, -1, 1);
    pointer.ty = THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1);
}, { passive: true });

// touching it gives a spin
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let spin = 0, angle = 0;
function poke(e) {
    if (!star) return;
    const r = hero.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    if (ray.intersectObject(star).length) spin = Math.min(spin + 0.05, 0.35);
}
hero.addEventListener('pointermove', poke, { passive: true });
hero.addEventListener('pointerdown', poke, { passive: true });

/* ---------- loop ---------- */
const clock = new THREE.Clock();
let running = false;

function frame() {
    const t = posterMode ? 0 : clock.getElapsedTime();
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    if (star) {
        spin *= 0.97; angle += (reduceMotion || posterMode ? 0 : 0.0025) + spin;
        star.position.copy(home).add(new THREE.Vector3(0, Math.sin(t * 0.7) * size * 0.015, 0));
        star.rotation.set(0.18 + pointer.y * 0.35 + Math.sin(t * 0.45) * 0.06,
                          -0.32 + pointer.x * 0.5 + Math.sin(t * 0.3) * 0.08,
                          0.2 + angle);
    }
    renderer.render(scene, camera);
    if (running) requestAnimationFrame(frame);
}

function start() { if (!running && !reduceMotion && !posterMode) { running = true; clock.start(); requestAnimationFrame(frame); } }
function stop() { running = false; }

async function build() {
    const s = await loadShape('ast-hd');
    star = new THREE.Mesh(s.geometry, material);
    scene.add(star);
    layout();
    frame();
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
    frame();
    requestAnimationFrame(() => {
        hero.classList.add('has-3d', 'is-live');
        dispatchEvent(new Event('hero:live'));
    });
}

layout();
build();
new ResizeObserver(() => { layout(); if (!running) frame(); }).observe(hero);
new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(hero);
document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
