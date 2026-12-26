/**
 * The photographed textures as phones hold them: ASTC blocks written by scripts/build_phone_textures.py. They go from
 * the download to the graphics card without being unpacked, where a picture would take four to nine times as much twice.
 */
import * as THREE from 'three';
import { fetchCampus } from './download';
import { letGo } from './letGo';

const FORMATS: Record<number, THREE.CompressedPixelFormat> = { 4: THREE.RGBA_ASTC_4x4_Format, 5: THREE.RGBA_ASTC_5x5_Format };

/** `repeat` wraps the texture round. Rows are stored the way the sampler of each expects them. */
const PICTURES = {
  ground: { colour: false, repeat: true, sharpness: 8 },
  bark: { colour: false, repeat: true, sharpness: 4 },
  leaves: { colour: true, repeat: false, sharpness: 4 },
  leaves_surface: { colour: false, repeat: false, sharpness: 4 },
  people: { colour: true, repeat: false, sharpness: 4 },
  splatmap: { colour: false, repeat: false, sharpness: 1 },
  coast_cover: { colour: false, repeat: false, sharpness: 4 },
  coast_relief: { colour: false, repeat: false, sharpness: 4 },
} as const;
type Picture = keyof typeof PICTURES;

/**
 * Whether the graphics card shows packed screen colours at every size. The iPhone simulator says it can but leaves all
 * sizes below the largest blank, so trees lose their leaves. Draws one pixel from a small size of a white texture.
 */
export function drawsPacked(renderer: THREE.WebGLRenderer): boolean {
  const gl = renderer.getContext() as WebGL2RenderingContext, astc = gl.getExtension('WEBGL_compressed_texture_astc');
  if (!astc) return false;
  const size = 64, levels = 7, packed = gl.createTexture(), target = gl.createTexture(), frame = gl.createFramebuffer(), program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, '#version 300 es\nvoid main(){gl_Position=vec4(0.,0.,0.,1.);gl_PointSize=1.;}'],
    [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform sampler2D map;out vec4 colour;void main(){colour=textureLod(map,vec2(.5),3.);}'],
  ].map(([kind, source]) => {
    const shader = gl.createShader(kind as number)!;
    gl.shaderSource(shader, source as string);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    return shader;
  });
  gl.linkProgram(program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, target);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0);
  gl.bindTexture(gl.TEXTURE_2D, packed);
  gl.texStorage2D(gl.TEXTURE_2D, levels, astc.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR, size, size);
  for (let level = 0; level < levels; level++) {
    const edge = size >> level, blocks = new Uint32Array(Math.ceil(edge / 4) ** 2 * 4).fill(0xffffffff);
    for (let i = 0; i < blocks.length; i += 4) blocks[i] = 0xfffffdfc;
    gl.compressedTexSubImage2D(gl.TEXTURE_2D, level, 0, 0, edge, edge, astc.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR, new Uint8Array(blocks.buffer));
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.viewport(0, 0, 1, 1);
  gl.useProgram(program);
  gl.drawArrays(gl.POINTS, 0, 1);
  const pixel = new Uint8Array(4);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(frame);
  gl.deleteTexture(packed);
  gl.deleteTexture(target);
  gl.deleteProgram(program);
  for (const shader of shaders) gl.deleteShader(shader);
  renderer.resetState();
  return pixel.every((value) => value > 250);
}

const ready = new Map<Picture, THREE.CompressedTexture>();
let loading: Promise<void> | undefined;

async function load(name: Picture, renderer: THREE.WebGLRenderer): Promise<void> {
  const file = await fetchCampus(`/textures/phone/${name}.bin.gz`), view = new DataView(file);
  if (String.fromCharCode(...new Uint8Array(file, 0, 4)) !== 'UCTX') throw new Error(`Unsupported texture file: ${name}.`);
  const [edge, width, height, layers, levels] = [4, 8, 12, 16, 20].map((at) => view.getUint32(at, true));
  const mipmaps: THREE.CompressedTextureMipmap[] = [];
  for (let level = 0, at = 24; level < levels; level++) {
    const w = Math.max(1, width >> level), h = Math.max(1, height >> level), size = Math.ceil(w / edge) * Math.ceil(h / edge) * 16 * layers;
    mipmaps.push({ data: new Uint8Array(file, at, size), width: w, height: h });
    at += size;
  }
  const { colour, repeat, sharpness } = PICTURES[name];
  const texture = layers > 1
    ? new THREE.CompressedArrayTexture(mipmaps, width, height, layers, FORMATS[edge])
    : new THREE.CompressedTexture(mipmaps, width, height, FORMATS[edge]);
  texture.name = name;
  texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = sharpness;
  texture.needsUpdate = true;
  renderer.initTexture(texture);
  renderer.getContext().flush();
  letGo(new Uint8Array(file));
  ready.set(name, texture);
}

/** Fetches all of them and hands each to the graphics card as soon as it is here. */
export function loadPhoneTextures(renderer?: THREE.WebGLRenderer): Promise<void> {
  loading ??= Promise.all((Object.keys(PICTURES) as Picture[]).map((name) => load(name, renderer!))).then(() => undefined);
  return loading;
}

/** A loaded texture, or undefined where the original pictures are in use. */
export const phoneTexture = (name: Picture): THREE.CompressedTexture | undefined => ready.get(name);
