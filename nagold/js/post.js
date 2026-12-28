// Himmel mit volumetrischen Wolken (einmal berechnet) und Bildnachbearbeitung (Umgebungsverdeckung, Dunst, Farbe)
import * as THREE from 'three';
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(quad);
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const run = (r, m, t) => { quad.material = m; r.setRenderTarget(t); r.render(qs, qc); };
export class Sky {
  constructor(ren, scene, low) {
    this.r = ren; const n = 48, d = new Uint8Array(n * n * n * 4); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 256; const v = this.vol = new THREE.Data3DTexture(d, n, n, n); v.wrapS = v.wrapT = v.wrapR = THREE.RepeatWrapping; v.magFilter = v.minFilter = THREE.LinearFilter; v.needsUpdate = true;
    this.w = low ? 1536 : 2048; this.h = low ? 512 : 640; this.rt = new THREE.WebGLRenderTarget(this.w, this.h, { type: THREE.HalfFloatType, depthBuffer: false }); this.rt.texture.wrapS = THREE.RepeatWrapping; this.rt.texture.generateMipmaps = false;
    this.u = { vol: { value: v }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sd: { value: new THREE.Vector3() }, sc: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, cov: { value: .5 }, st: { value: 0 } };
    this.bake = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VS, fragmentShader: `precision highp float; precision highp sampler3D; varying vec2 u; uniform sampler3D vol; uniform vec3 top,hor,sd,sc,amb; uniform float cov,st;
      float n(vec3 p){ return texture(vol,p/48.).r; } float fb(vec3 p){ return n(p)*.5+n(p*2.03+5.1)*.25+n(p*4.1+1.7)*.13+n(p*8.3)*.075+n(p*16.7)*.045; }
      float den(vec3 p){ float h=(p.y-1300.)/1500.; if(h<0.||h>1.) return 0.; float base=n(vec3(p.xz/2300.,3.).xzy)*.62+n(vec3(p.xz/900.,9.).xzy)*.38; float c=smoothstep(cov,cov+.28,base); if(c<=0.) return 0.; float prof=smoothstep(0.,.07,h)*smoothstep(c*.95+.05,c*.35,h); return max(0.,c*prof*1.25-fb(p/330.)*(.7+h*.4))*2.4; }
      void main(){ float a=u.x*6.2831853, y=u.y*u.y; float c=sqrt(1.-y*y); vec3 v=vec3(cos(a)*c,y,sin(a)*c); vec3 col=mix(hor,top,pow(y,.42)); float s=max(dot(v,sd),0.); col+=sc*(pow(s,6.)*.10+pow(s,60.)*.35);
        if(y>.018){ float t0=1300./y,t1=min(2800./y,t0+9000.); const int N=56; float dt=(t1-t0)/float(N), T=1.; vec3 L=vec3(0.); float t=t0+dt*fract(sin(dot(u,vec2(12.98,78.2)))*43758.5); float ph=.55+.9*pow(s,8.);
          for(int i=0;i<N;i++){ vec3 p=v*t; float d=den(p); if(d>.002){ float o=0.; for(int k=1;k<5;k++) o+=den(p+sd*float(k*k)*42.)*float(k)*26.; float lt=exp(-o*.028)*.85+exp(-o*.006)*.22; float hh=clamp((p.y-1300.)/1500.,0.,1.); vec3 e=sc*lt*ph*1.5+amb*(.55+.75*hh); float tr=exp(-d*dt*.012); L+=T*(1.-tr)*e; T*=tr; if(T<.02) break; } t+=dt; }
          float far=exp(-t0*.000035)*smoothstep(.018,.07,y); col=mix(col,col*T+L,far); }
        if(st>0.){ vec2 g=vec2(a*90.,y*160.); float h=fract(sin(dot(floor(g),vec2(127.1,311.7)))*43758.5); col+=step(.9965,h)*smoothstep(.45,.1,length(fract(g)-.5))*.8*smoothstep(.05,.3,y); } gl_FragColor=vec4(col,1.); }` });
    const du = { t: { value: this.rt.texture }, sd: this.u.sd, sc: this.u.sc, gr: { value: new THREE.Color() }, sun: { value: 1 } }; this.du = du;
    const frag = 'precision highp float; varying vec3 d; uniform sampler2D t; uniform vec3 sd,sc,gr; uniform float sun; void main(){ vec3 v=normalize(d); float y=max(v.y,.0005); vec3 c=texture2D(t,vec2(atan(v.z,v.x)/6.2831853,sqrt(y))).rgb; if(v.y<0.) c=mix(c,gr,smoothstep(0.,-.12,v.y)); c+=sc*sun*smoothstep(.99985,.99995,dot(v,sd))*24.; gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: du, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: frag })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -1; scene.add(this.mesh); this.scene = scene; this.pm = new THREE.PMREMGenerator(ren);
  }
  set(t) {
    const u = this.u; u.top.value.set(t.top); u.hor.value.set(t.hor); u.sc.value.set(t.sc).multiplyScalar(t.sk); u.amb.value.set(t.camb); u.sd.value.set(...t.dir).normalize(); u.cov.value = t.cov; u.st.value = t.stars || 0; this.du.gr.value.set(t.gr);
    const r = this.r, au = r.autoClear; r.autoClear = false; const S = 8; for (let i = 0; i < S; i++) { this.rt.scissorTest = true; this.rt.scissor.set(0, i * this.h / S, this.w, this.h / S); run(r, this.bake, this.rt); r.getContext().flush(); } this.rt.scissorTest = false; r.setRenderTarget(null); r.autoClear = au;
    this.du.sun.value = 0; const s = new THREE.Scene(), p = this.mesh.parent; s.add(this.mesh); this.mesh.position.set(0, 0, 0); this.env?.dispose(); this.env = this.pm.fromScene(s, 0, .1, 20000); p.add(this.mesh); this.du.sun.value = 1; this.scene.environment = this.env.texture;
  }
}
export class Post {
  constructor(ren, low) {
    this.r = ren; this.low = low; this.ao = true; const o = { type: THREE.HalfFloatType, samples: low ? 2 : 4 }; this.rt = new THREE.WebGLRenderTarget(4, 4, o); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.a = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, format: THREE.RGBAFormat });
    const U = this.u = { c: { value: this.rt.texture }, d: { value: this.rt.depthTexture }, a: { value: this.a.texture }, pi: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2() }, sc: { value: 1 }, on: { value: 1 }, sat: { value: 1 } };
    const H = 'precision highp float; varying vec2 u; uniform sampler2D c,d,a; uniform mat4 pi; uniform vec2 res,nf; uniform float sc,on,sat; float lin(float z){ return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); } vec3 pos(vec2 q){ float z=texture2D(d,q).r; vec4 p=pi*vec4(q*2.-1.,z*2.-1.,1.); return p.xyz/p.w; }';
    this.mA = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: H + `void main(){ vec3 p=pos(u); float z=-p.z; if(z>260.){ gl_FragColor=vec4(1.,1.,0.,1.); return; } vec2 e=1./res; vec3 r=pos(u+vec2(e.x,0.))-p,l=p-pos(u-vec2(e.x,0.)),t=pos(u+vec2(0.,e.y))-p,b=p-pos(u-vec2(0.,e.y)); vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
      float R=min(1.7,z*.25), an=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))*6.283, o=0.; const int N=${low ? 8 : 13}; for(int i=0;i<N;i++){ float k=(float(i)+.5)/float(N), g=an+float(i)*2.4; vec2 q=u+vec2(cos(g),sin(g)*res.x/res.y)*k*R*sc/z; vec3 v=pos(q)-p; float m=dot(v,v); o+=max(0.,dot(v,n)/sqrt(m+1e-4)-.09)*smoothstep(R*R*2.,0.,m); } float f=clamp(1.-o/float(N)*2.3,0.,1.); f=mix(f,1.,smoothstep(120.,260.,z)); gl_FragColor=vec4(f,1.,0.,1.); }` });
    this.mC = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, vertexShader: VS, fragmentShader: H + `void main(){ vec3 col=texture2D(c,u).rgb; if(on>.5){ float z=lin(texture2D(d,u).r),w=0.,s=0.; vec2 e=2./res; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 q=u+(vec2(x,y)-.5)*e; float k=1./(1e-3+abs(lin(texture2D(d,q).r)-z)/z*20.+.05); s+=texture2D(a,q).r*k; w+=k; } float o=s/w; col*=mix(vec3(o),vec3(1.),vec3(.06,.03,0.)); }
      col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,sat); vec2 v=u-.5; col*=1.-dot(v,v)*.32; gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; }` });
  }
  size(w, h) { this.rt.setSize(w, h); this.a.setSize(w >> 1, h >> 1); this.u.res.value.set(w, h); }
  render(scene, cam) { const r = this.r, U = this.u; r.setRenderTarget(this.rt); r.render(scene, cam); U.pi.value.copy(cam.projectionMatrixInverse); U.nf.value.set(cam.near, cam.far); U.sc.value = cam.projectionMatrix.elements[0] * .5; U.on.value = +this.ao; if (this.ao) run(r, this.mA, this.a); run(r, this.mC, null); }
}
