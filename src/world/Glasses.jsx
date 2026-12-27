// Hassaan's clear-framed glasses, modelled from code.
import { useMemo } from 'react';
import { CatmullRomCurve3, ExtrudeGeometry, Path, Shape, TubeGeometry, Vector2, Vector3 } from 'three';

export const LENS_X = 1.32;

// Soft rounded-square lens outline, a little wider at the top. grow offsets it outward.
export function lensPoints(grow = 0, n = 72, sx = 1.04, sy = .84) {
  return Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / 3.3;
    const x = Math.sign(c) * Math.pow(Math.abs(c), e), y = Math.sign(s) * Math.pow(Math.abs(s), e);
    return new Vector2(x * (sx + grow) * (1 + y * .055), y * (sy + grow));
  });
}

function useParts() {
  return useMemo(() => {
    const rimShape = new Shape(lensPoints(.17));
    rimShape.holes.push(new Path(lensPoints(0).reverse()));
    const bevel = { bevelEnabled: true, bevelThickness: .05, bevelSize: .045, bevelSegments: 5, curveSegments: 8 };
    const rim = new ExtrudeGeometry(rimShape, { depth: .13, ...bevel });
    rim.translate(0, 0, -.065);

    const glass = new ExtrudeGeometry(new Shape(lensPoints(.02)), { depth: .02, bevelEnabled: false });
    // Curve the lens slightly so reflections slide across it.
    const p = glass.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - (p.getX(i) ** 2 + p.getY(i) ** 2) * .05 + .03);
    glass.computeVertexNormals();

    const bridge = new TubeGeometry(new CatmullRomCurve3([new Vector3(-.24, .2, 0), new Vector3(-.1, .33, .05), new Vector3(.1, .33, .05), new Vector3(.24, .2, 0)]), 24, .1, 12);

    // Temple arm in side view: straight, then down behind the ear.
    const arm = new Shape();
    arm.moveTo(0, .17); arm.lineTo(2.9, .1); arm.quadraticCurveTo(3.5, .06, 3.95, -.75);
    arm.quadraticCurveTo(3.98, -.95, 3.8, -.92); arm.quadraticCurveTo(3.4, -.14, 2.85, -.1); arm.lineTo(0, -.13); arm.closePath();
    const temple = new ExtrudeGeometry(arm, { depth: .08, ...bevel, bevelThickness: .03, bevelSize: .025 });
    temple.rotateY(Math.PI / 2);
    return { rim, glass, bridge, temple };
  }, []);
}

// Clear plastic is almost invisible face on and bright where it curves away.
const clearEdges = shader => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
    float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.6);
    float shine = smoothstep(.25, 1.1, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)));
    outgoingLight += vec3(.7, .9, 1.) * rim * .35;
    diffuseColor.a = clamp(diffuseColor.a * .5 + rim * .75 + shine * .6, 0., 1.);
    #include <opaque_fragment>`);
};

export default function Glasses({ lens = .2, frame = .3, ...props }) {
  const { rim, glass, bridge, temple } = useParts();
  const acetate = <meshPhysicalMaterial color="#8fb7c2" roughness={.05} transparent opacity={frame} clearcoat={1} envMapIntensity={3} depthWrite={false} onBeforeCompile={clearEdges} />;
  return (
    <group {...props}>
      {[-1, 1].map(s => (
        <group key={s}>
          <mesh geometry={rim} position-x={s * LENS_X}>{acetate}</mesh>
          <mesh geometry={glass} position-x={s * LENS_X} renderOrder={2}>
            {/* Blue-violet anti-reflective coating */}
            <meshPhysicalMaterial color="#5a55ff" metalness={.2} roughness={.03} transparent opacity={lens} iridescence={1} iridescenceIOR={1.9} iridescenceThicknessMaximum={420} clearcoat={1} envMapIntensity={2.6} depthWrite={false} />
          </mesh>
          <mesh geometry={temple} position={[s * 2.46 - .04, .34, -.05]} rotation-y={s * -.04}>{acetate}</mesh>
          <mesh position={[s * 2.42, .34, .07]}>
            <sphereGeometry args={[.045, 16, 12]} />
            <meshStandardMaterial color="#dfe8ea" metalness={1} roughness={.2} />
          </mesh>
        </group>
      ))}
      <mesh geometry={bridge}>{acetate}</mesh>
    </group>
  );
}
