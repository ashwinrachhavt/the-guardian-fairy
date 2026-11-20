/**
 * The orb's reticle (critic 2026-11-21): a soft ember ring that sits where an orb would go, there only while the orb
 * is hers and she has control. When aim assist has a mission target it settles on that target, smaller and brighter,
 * so she sees what the orb will reach before she clicks. A plain DOM element over the canvas, moved by the engine's
 * own frame loop (no React state per frame).
 */
import * as THREE from 'three/webgpu';

const RING = 'rgb(242 196 109 / 0.55)';
const LOCKED = 'rgb(242 196 109 / 0.95)';

export class Reticle {
  private readonly ring: HTMLDivElement;
  private shown = false;
  private locked = false;
  private readonly screen = new THREE.Vector3();

  constructor(container: HTMLElement) {
    const ring = document.createElement('div');
    ring.setAttribute('aria-hidden', 'true');
    ring.dataset.reticle = '';
    Object.assign(ring.style, {
      position: 'absolute',
      left: '0',
      top: '0',
      width: '22px',
      height: '22px',
      marginLeft: '-11px',
      marginTop: '-11px',
      borderRadius: '50%',
      border: `1.5px solid ${RING}`,
      boxShadow: '0 0 8px rgb(242 196 109 / 0.35), inset 0 0 4px rgb(242 196 109 / 0.25)',
      pointerEvents: 'none',
      opacity: '0',
      transition: 'opacity 300ms cubic-bezier(0.22, 1, 0.36, 1), width 180ms cubic-bezier(0.22, 1, 0.36, 1), height 180ms cubic-bezier(0.22, 1, 0.36, 1), margin 180ms cubic-bezier(0.22, 1, 0.36, 1), border-color 180ms linear',
      zIndex: '2',
      willChange: 'transform',
    });
    // a small ember point at the centre
    const dot = document.createElement('div');
    Object.assign(dot.style, { position: 'absolute', left: '50%', top: '50%', width: '3px', height: '3px', margin: '-1.5px 0 0 -1.5px', borderRadius: '50%', background: LOCKED });
    ring.appendChild(dot);
    container.appendChild(ring);
    this.ring = ring;
  }

  /** show it over `at` (world) as seen by `camera`, or hide it; `locked` when aim assist has a target there */
  update(shown: boolean, at: THREE.Vector3, locked: boolean, camera: THREE.Camera, width: number, height: number) {
    this.screen.copy(at).project(camera);
    const inView = this.screen.z < 1 && Math.abs(this.screen.x) < 1 && Math.abs(this.screen.y) < 1;
    const show = shown && inView;
    if (show !== this.shown) {
      this.shown = show;
      this.ring.style.opacity = show ? '1' : '0';
    }
    if (!show) return;
    if (locked !== this.locked) {
      this.locked = locked;
      const size = locked ? 16 : 22;
      Object.assign(this.ring.style, { width: `${size}px`, height: `${size}px`, marginLeft: `${-size / 2}px`, marginTop: `${-size / 2}px`, borderColor: locked ? LOCKED : RING });
    }
    const x = (this.screen.x * 0.5 + 0.5) * width;
    const y = (-this.screen.y * 0.5 + 0.5) * height;
    this.ring.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  dispose() {
    this.ring.remove();
  }
}
