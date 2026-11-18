/** Loose aliases for TSL node types at module boundaries (the generated generics are too strict to pass around). */
import type * as THREE from 'three/webgpu';

export type FloatNode = THREE.Node<'float'>;
export type Vec3Node = THREE.Node<'vec3'>;
export type FloatUniform = THREE.UniformNode<'float', number>;
export type Vec4Node = THREE.Node<'vec4'>;
