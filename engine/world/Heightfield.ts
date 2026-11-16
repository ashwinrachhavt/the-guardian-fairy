/** A square grid of heights (m) centred on the origin, sampled bilinearly. Y is up, units are metres. */
export class Heightfield {
  readonly cell: number;
  readonly half: number;

  constructor(
    /** vertices per side */
    readonly resolution: number,
    /** world size per side (m) */
    readonly size: number,
    readonly heights: Float32Array,
  ) {
    if (heights.length !== resolution * resolution) throw new Error(`heights length ${heights.length} != ${resolution}²`);
    this.cell = size / (resolution - 1);
    this.half = size / 2;
  }

  static fromFunction(resolution: number, size: number, f: (x: number, z: number) => number): Heightfield {
    const heights = new Float32Array(resolution * resolution);
    const cell = size / (resolution - 1);
    for (let j = 0; j < resolution; j++) {
      for (let i = 0; i < resolution; i++) heights[j * resolution + i] = f(-size / 2 + i * cell, -size / 2 + j * cell);
    }
    return new Heightfield(resolution, size, heights);
  }

  private at(i: number, j: number): number {
    const r = this.resolution;
    const ci = Math.min(r - 1, Math.max(0, i));
    const cj = Math.min(r - 1, Math.max(0, j));
    return this.heights[cj * r + ci] ?? 0;
  }

  heightAt(x: number, z: number): number {
    const gx = (x + this.half) / this.cell;
    const gz = (z + this.half) / this.cell;
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const top = this.at(i, j) * (1 - fx) + this.at(i + 1, j) * fx;
    const bottom = this.at(i, j + 1) * (1 - fx) + this.at(i + 1, j + 1) * fx;
    return top * (1 - fz) + bottom * fz;
  }

  contains(x: number, z: number, margin = 0): boolean {
    const h = this.half - margin;
    return x >= -h && x <= h && z >= -h && z <= h;
  }
}
