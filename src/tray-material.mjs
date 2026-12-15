import * as THREE from 'three';

// Millimetres in the tray's own plane. The lining, rim, and contact with
// the background share one draw call, even when the drawer changes size.
export function createTray() {
  const grain = new Uint8Array(256 * 256);
  let seed = 247;
  for (let i = 0; i < grain.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grain[i] = seed >>> 24;
  }
  const nap = new THREE.DataTexture(grain, 256, 256, THREE.RedFormat);
  nap.wrapS = nap.wrapT = THREE.RepeatWrapping;
  nap.minFilter = nap.magFilter = THREE.LinearFilter;
  nap.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      nap: {value:nap}, size: {value:new THREE.Vector2()},
      centers: {value:new Float32Array(5)}, fade: {value:0}
    },
    vertexShader: `
      varying vec2 pos;
      uniform vec2 size;
      void main() {
        pos = (uv - .5) * (size + 32.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D nap;
      uniform vec2 size;
      uniform float centers[5];
      uniform float fade;
      varying vec2 pos;

      float rect(vec2 p, vec2 halfSize, float r) {
        vec2 q = abs(p) - halfSize + r;
        return min(max(q.x,q.y),0.) + length(max(q,0.)) - r;
      }
      float grain(vec2 p) { return texture2D(nap,p / 256.).r - .5; }
      void main() {
        vec2 p = pos;
        float d = -rect(p, size*.5, 10.);
        vec2 gradient = vec2(dFdx(d),dFdy(d));
        float aa = max(.25, fwidth(d)*.55);
        float edge = smoothstep(-aa,aa,d);
        if (edge == 0.) {
          float shadow = rect(p-vec2(1.8,-4.),size*.5,10.);
          gl_FragColor = vec4(.008,.013,.022,fade*.72*(1.-smoothstep(-5.,12.,shadow)));
          return;
        }
        vec2 uv = p/size + .5;
        float light = dot(gradient,vec2(.48,-.86))/max(.001,length(gradient));
        float key = 1. - length((uv-vec2(.28,.82))*vec2(.92,.56));
        float fibre = grain(p*1.57) + .5*grain(p*vec2(.56,1.1));
        float pile = grain(p*.097) + .6*grain(p*.041);
        // Smoked steel. Distinct outer bevel, brushed land, and inner reveal.
        float polish = .5+.5*cos(uv.x*11. + uv.y*3.);
        float steel = .212 + .18*polish + .065*grain(vec2(p.x*.02,p.y*2.));
        steel += (.28+.22*light)*exp(-pow(abs(d-1.1)/.95,2.));
        steel -= .18*smoothstep(2.,4.5,d);
        steel += (.23-.18*light)*exp(-pow(abs(d-5.)/.66,2.));
        vec3 rim = vec3(.94,.97,1.)*steel;

        // A single piece of brushed microsuede rolls over the dividers.
        float pitch = centers[1]-centers[0];
        float x = abs(p.x-centers[0]);
        for (int i=1;i<5;i++) x=min(x,abs(p.x-centers[i]));
        // Only the four internal boundaries have bolsters. Keep the
        // outer bays continuous all the way to the frame.
        float ridge = size.x;
        for (int i=1;i<5;i++) {
          float divider = .5*(centers[i-1]+centers[i]);
          if (abs(p.x-divider)<abs(ridge)) ridge=p.x-divider;
        }
        float roll = exp(-ridge*ridge/26.);
        float wall = exp(-ridge*ridge/136.);
        float direction = -sign(ridge);
        float napLight = .21 + .15*key + .075*fibre + .029*pile;
        napLight += (.22*roll-.14*wall+.13*direction*(wall-roll))
          * smoothstep(8.,16.,d);
        // Pinched seam down the spine of each upholstered divider.
        float seam = 1.-smoothstep(.1,1.3,abs(ridge));
        napLight -= seam*.125*smoothstep(10.,18.,d);
        // Short-pile depressions remain visible in the empty compartment.
        float seat = rect(vec2(x,p.y), vec2(min(17.,pitch*.33),73.),7.);
        napLight -= .04*(1.-smoothstep(-5.,5.,seat));
        napLight *= 1.-(.73-.15*light)*exp(-max(0.,d-7.)/5.8);
        napLight *= .75+.25*smoothstep(5.,10.,d);
        vec3 suede = vec3(.88,.964,1.05)*napLight;
        vec3 color = mix(rim,suede,smoothstep(5.6-aa,5.6+aa,d));
        gl_FragColor = vec4(color,edge*fade);
      }`
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), material);
  mesh.renderOrder = -5;
  return mesh;
}
