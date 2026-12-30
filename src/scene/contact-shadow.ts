import {
  Color,
  DoubleSide,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from 'three';
import type { Object3D, Texture, WebGLRenderer } from 'three';

const FLAT_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';

interface Options {
  width: number;
  depth: number;
  /** Высота, на которой лежит тень, и докуда вверх она замечает предметы. */
  height: number;
  range: number;
  /** Радиусы размытия, от большого к малому. */
  blur: readonly number[];
  color: string;
  strength: number;
}

/** Мягкое затенение под предметами: вид снизу по высоте, размытый в два прохода. Считается, только когда что-то сдвинулось. */
export class ContactShadow {
  readonly mesh: Mesh;
  private readonly targets: readonly [WebGLRenderTarget, WebGLRenderTarget];
  private readonly camera: OrthographicCamera;
  private readonly byHeight: ShaderMaterial;
  private readonly blurMaterial: ShaderMaterial;
  private readonly blurFrom: { value: Texture | null } = { value: null };
  private readonly blurSpread = { value: new Vector2() };
  private readonly screen = new Scene();
  private readonly screenCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(
    private readonly options: Options,
    resolution: number,
  ) {
    const { width, depth, height, range, color, strength } = options;
    const target = (): WebGLRenderTarget =>
      new WebGLRenderTarget(resolution, Math.round((resolution * depth) / width), { minFilter: LinearFilter, magFilter: LinearFilter });
    this.targets = [target(), target()];

    this.camera = new OrthographicCamera(-width / 2, width / 2, depth / 2, -depth / 2, 0, range + 0.4);
    this.camera.position.set(0, height, 0);
    this.camera.up.set(0, 0, 1);
    this.camera.lookAt(0, height + 1, 0);

    this.byHeight = new ShaderMaterial({
      side: DoubleSide,
      uniforms: { base: { value: height }, range: { value: range } },
      vertexShader:
        'varying float vHeight; void main() { vec4 world = modelMatrix * vec4(position, 1.); vHeight = world.y; gl_Position = projectionMatrix * viewMatrix * world; }',
      fragmentShader:
        'uniform float base; uniform float range; varying float vHeight; void main() { gl_FragColor = vec4(0., 0., 0., pow(clamp(1. - (vHeight - base) / range, 0., 1.), 1.4)); }',
    });
    this.blurMaterial = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { map: this.blurFrom, spread: this.blurSpread },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D map; uniform vec2 spread; varying vec2 vUv;
        void main() {
          float shade = 0., total = 0.;
          for (int i = -12; i <= 12; i++) {
            float offset = float(i) / 12., weight = exp(-3. * offset * offset);
            shade += texture2D(map, vUv + spread * offset).a * weight;
            total += weight;
          }
          gl_FragColor = vec4(0., 0., 0., shade / total);
        }`,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), this.blurMaterial);
    quad.frustumCulled = false;
    this.screen.add(quad);

    this.mesh = new Mesh(
      new PlaneGeometry(width, depth),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { map: { value: this.targets[0].texture }, color: { value: new Color(color) }, strength: { value: strength } },
        vertexShader: FLAT_VERTEX,
        fragmentShader: `uniform sampler2D map; uniform vec3 color; uniform float strength; varying vec2 vUv;
          void main() {
            vec2 edge = smoothstep(vec2(0.), vec2(.10), min(vUv, 1. - vUv));
            float shade = max(0., texture2D(map, vec2(vUv.x, 1. - vUv.y)).a - .02);
            gl_FragColor = vec4(color, shade * edge.x * edge.y * strength);
          }`,
      }),
    );
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = height + 0.004;
    this.mesh.renderOrder = 1;
  }

  /** hidden: всё, что не должно отбрасывать это затенение. */
  bake(renderer: WebGLRenderer, scene: Scene, hidden: readonly Object3D[]): void {
    const wasVisible = hidden.map((object) => object.visible);
    for (const object of hidden) object.visible = false;
    renderer.shadowMap.enabled = false;
    scene.overrideMaterial = this.byHeight;
    this.render(renderer, this.targets[0], scene, this.camera);
    scene.overrideMaterial = null;

    const { width, depth, blur } = this.options;
    for (const radius of blur) {
      this.smear(renderer, this.targets, [radius / width, 0]);
      this.smear(renderer, [this.targets[1], this.targets[0]], [0, radius / depth]);
    }
    renderer.setRenderTarget(null);
    renderer.shadowMap.enabled = true;
    hidden.forEach((object, index) => {
      object.visible = wasVisible[index] ?? true;
    });
  }

  dispose(): void {
    for (const target of this.targets) target.dispose();
    this.byHeight.dispose();
    this.blurMaterial.dispose();
  }

  private smear(renderer: WebGLRenderer, [from, to]: readonly [WebGLRenderTarget, WebGLRenderTarget], spread: [number, number]): void {
    this.blurFrom.value = from.texture;
    this.blurSpread.value.set(...spread);
    this.render(renderer, to, this.screen, this.screenCamera);
  }

  private render(renderer: WebGLRenderer, target: WebGLRenderTarget, scene: Scene, camera: OrthographicCamera): void {
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(scene, camera);
  }
}
