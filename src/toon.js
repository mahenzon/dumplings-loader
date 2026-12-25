import { BackSide, Color, DataTexture, RedFormat, ShaderMaterial } from 'three';

/** Stepped gradient for MeshToonMaterial. More levels → softer, less "cel" look. */
export function createGradientMap(levels = [0.46, 0.58, 0.7, 0.82, 0.92, 1]) {
  const data = Uint8Array.from(levels, (level) => Math.round(level * 255));
  const texture = new DataTexture(data, levels.length, 1, RedFormat);
  texture.needsUpdate = true;
  return texture;
}

/** Inverted-hull outline: back faces pushed out along normals. Optional. */
export function createOutlineMaterial(color, thickness) {
  return new ShaderMaterial({
    side: BackSide,
    uniforms: {
      color: { value: new Color(color) },
      thickness: { value: thickness },
    },
    vertexShader: /* glsl */ `
      uniform float thickness;
      void main() {
        vec3 transformed = position + normalize(normal) * thickness;
        #include <project_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      void main() {
        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });
}
