import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
// Sur iOS/Android, Metro résout ce paquet vers sa version native (expo-gl) ; sur le web, vers la version DOM.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { STRATUM_LABEL_FR } from '@guildes/engine';
import { Text } from '@/components/AppText';
import { F, HOME, STRATUM_STYLE } from '@/components/theme';
import { sceneExtent, type Body3D } from '@/lib/guild3d';

/** Orientation de la caméra : azimut et inclinaison (radians), distance (mètres). */
interface Orbit {
  theta: number;
  phi: number;
  dist: number;
}

const PHI_MIN = 0.2; // presque à la verticale
const PHI_MAX = 1.66; // un peu sous l'horizon, pour voir les racines

/**
 * Vue 3D d'une guilde à maturité : chaque plante à sa place du plan, à sa hauteur et sa largeur adultes,
 * colorée par strate. Un doigt (ou la souris) fait tourner, deux doigts ou les boutons zooment.
 */
export default function Guild3D({ bodies, height = 380 }: { bodies: Body3D[]; height?: number }) {
  const ext = useMemo(() => sceneExtent(bodies), [bodies]);
  const home = useMemo<Orbit>(() => ({ theta: -0.6, phi: 1.1, dist: Math.max(ext.radius * 2.8, ext.top * 2.2) }), [ext]);
  const orbit = useRef<Orbit>({ ...home });
  const redraw = useRef<() => void>(() => {});
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    orbit.current = { ...home };
    redraw.current();
  }, [home]);

  const zoom = (k: number) => {
    const o = orbit.current;
    o.dist = Math.min(ext.radius * 10, Math.max(ext.radius * 0.8, o.dist * k));
    redraw.current();
  };

  const pan = useMemo(() => {
    let last = { x: 0, y: 0 };
    let pinch = 0;
    const spread = (t: readonly { pageX: number; pageY: number }[]) => Math.hypot(t[0].pageX - t[1].pageX, t[0].pageY - t[1].pageY);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (_, g) => {
        last = { x: g.dx, y: g.dy };
        pinch = 0;
      },
      onPanResponderMove: (e, g) => {
        const t = e.nativeEvent.touches;
        if (t && t.length >= 2) {
          const d = spread(t);
          if (pinch) zoom(pinch / d);
          pinch = d;
          return;
        }
        const o = orbit.current;
        o.theta -= (g.dx - last.x) * 0.01;
        o.phi = Math.min(PHI_MAX, Math.max(PHI_MIN, o.phi - (g.dy - last.y) * 0.008));
        last = { x: g.dx, y: g.dy };
        redraw.current();
      },
    });
    // zoom ne dépend que de l'étendue de la scène
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ext]);

  const target = ext.top * 0.3;
  const step = ext.top > 12 ? 5 : ext.top > 4 ? 2 : 1;
  const strata = [...new Set(bodies.map((b) => b.stratum))].sort((a, b) => STRATUM_STYLE[a].n - STRATUM_STYLE[b].n);
  const sorted = [...bodies].sort((a, b) => b.height - a.height);

  return (
    <View style={{ gap: 12 }}>
      <View style={[s.stage, { height }]} {...pan.panHandlers} accessibilityLabel="Vue 3D de la guilde. Glissez pour tourner autour.">
        <Canvas frameloop="demand" camera={{ fov: 45, near: 0.1, far: 1000 }} style={{ flex: 1 }}>
          <Rig orbit={orbit} target={target} redraw={redraw} />
          <ambientLight intensity={0.75} />
          <hemisphereLight args={['#FFFFFF', '#8A6A4F', 0.5]} />
          <directionalLight position={[6, 14, 10]} intensity={1.4} />
          <Ground radius={ext.radius + 1} depth={Math.max(0.4, -Math.min(0, ...bodies.map((b) => b.height)) + 0.2)} />
          <Ruler x={-(ext.radius + 0.6)} z={ext.radius * 0.5} top={Math.ceil(ext.top / step) * step} step={step} />
          {bodies.map((b) => (
            <Plant3D key={b.id} b={b} dim={!!selected && selected !== b.id} />
          ))}
        </Canvas>
        <View style={s.tools}>
          <Tool label="+" a11y="Zoomer" onPress={() => zoom(0.8)} />
          <Tool label="−" a11y="Dézoomer" onPress={() => zoom(1.25)} />
          <Tool
            label="⟲"
            a11y="Revenir à la vue de départ"
            onPress={() => {
              orbit.current = { ...home };
              setSelected(null);
              redraw.current();
            }}
          />
        </View>
        <Text style={s.hint}>Graduations tous les {step} m</Text>
      </View>

      <View style={s.legend}>
        {strata.map((st) => (
          <View key={st} style={s.legendItem}>
            <View style={[s.swatch, { backgroundColor: STRATUM_STYLE[st].bg }]} />
            <Text style={s.legendText}>{STRATUM_LABEL_FR[st]}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: 6 }}>
        {sorted.map((b) => {
          const on = selected === b.id;
          return (
            <Pressable
              key={b.id}
              onPress={() => setSelected(on ? null : b.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[s.row, on && { borderColor: STRATUM_STYLE[b.stratum].bg, backgroundColor: '#FFFFFF' }]}
            >
              <View style={[s.swatch, { backgroundColor: STRATUM_STYLE[b.stratum].bg }]} />
              <Text style={s.rowName} numberOfLines={1}>
                {b.name}
              </Text>
              <Text style={s.rowMeta}>
                {b.height < 0 ? `${fmt(-b.height)} m sous terre` : `${fmt(b.height)} m de haut`} · {fmt(b.radius * 2)} m de large
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString('fr-FR');

/** Place la caméra selon l'orbite et expose un « redessiner » (rendu à la demande, économe en batterie). */
function Rig({ orbit, target, redraw }: { orbit: MutableRefObject<Orbit>; target: number; redraw: MutableRefObject<() => void> }) {
  const { camera, invalidate } = useThree();
  useEffect(() => {
    redraw.current = () => invalidate();
    invalidate();
  }, [invalidate, redraw]);
  useFrame(() => {
    const { theta, phi, dist } = orbit.current;
    camera.position.set(dist * Math.sin(phi) * Math.sin(theta), target + dist * Math.cos(phi), dist * Math.sin(phi) * Math.cos(theta));
    camera.lookAt(0, target, 0);
  });
  return null;
}

function Ground({ radius, depth }: { radius: number; depth: number }) {
  return (
    <group>
      {/* Surface du sol, légèrement transparente pour deviner les racines */}
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius, 48]} />
        <meshStandardMaterial color="#C9B98F" transparent opacity={0.7} />
      </mesh>
      {/* Épaisseur de terre, en coupe */}
      <mesh position={[0, -depth / 2 - 0.02, 0]}>
        <cylinderGeometry args={[radius, radius, depth, 48, 1, true]} />
        <meshStandardMaterial color="#8A6A4F" transparent opacity={0.25} side={2} />
      </mesh>
    </group>
  );
}

/** Mât gradué en mètres, au bord ouest de la scène. */
function Ruler({ x, z, top, step }: { x: number; z: number; top: number; step: number }) {
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  const w = Math.max(0.03, top / 220);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, top / 2, 0]}>
        <boxGeometry args={[w, top, w]} />
        <meshStandardMaterial color={HOME.ink} />
      </mesh>
      {ticks.map((t) => (
        <mesh key={t} position={[w * 4, t, 0]}>
          <boxGeometry args={[w * 9, w * 1.4, w]} />
          <meshStandardMaterial color={t % (step * 5) === 0 ? '#C0392B' : HOME.ink} />
        </mesh>
      ))}
    </group>
  );
}

function Plant3D({ b, dim }: { b: Body3D; dim: boolean }) {
  const color = STRATUM_STYLE[b.stratum].bg;
  const mat = <meshStandardMaterial color={color} flatShading transparent opacity={dim ? 0.18 : 1} depthWrite={!dim} />;
  const r = b.radius;
  const h = b.height;
  switch (b.shape) {
    case 'tree': {
      const crownH = h - b.crownBase;
      const trunkR = Math.max(0.06, Math.min(0.5, h * 0.025));
      return (
        <group position={[b.x, 0, b.z]}>
          <mesh position={[0, (b.crownBase + crownH * 0.3) / 2, 0]}>
            <cylinderGeometry args={[trunkR * 0.8, trunkR, b.crownBase + crownH * 0.3, 8]} />
            <meshStandardMaterial color="#6B4A2B" transparent opacity={dim ? 0.18 : 1} depthWrite={!dim} />
          </mesh>
          <mesh position={[0, b.crownBase + crownH / 2, 0]} scale={[r, crownH / 2, r]}>
            <sphereGeometry args={[1, 14, 10]} />
            {mat}
          </mesh>
        </group>
      );
    }
    case 'shrub':
      return (
        <mesh position={[b.x, h / 2, b.z]} scale={[r, h / 2, r]}>
          <sphereGeometry args={[1, 12, 8]} />
          {mat}
        </mesh>
      );
    case 'herb':
      return (
        <mesh position={[b.x, h / 2, b.z]}>
          <cylinderGeometry args={[r * 0.75, r * 0.45, h, 10]} />
          {mat}
        </mesh>
      );
    case 'ground':
      return (
        <mesh position={[b.x, h / 2, b.z]}>
          <cylinderGeometry args={[r, r, h, 16]} />
          {mat}
        </mesh>
      );
    case 'climber':
      // Colonne en treillis : la grimpante habille un support (arbre, pergola).
      return (
        <mesh position={[b.x, h / 2, b.z]}>
          <cylinderGeometry args={[Math.min(r, 0.6) * 0.6, Math.min(r, 0.6), h, 8, Math.max(2, Math.round(h))]} />
          <meshStandardMaterial color={color} wireframe transparent opacity={dim ? 0.18 : 1} depthWrite={!dim} />
        </mesh>
      );
    case 'root':
      // Cône pointe en bas, sous le sol.
      return (
        <mesh position={[b.x, h / 2, b.z]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[Math.max(r, 0.15), -h, 10]} />
          {mat}
        </mesh>
      );
  }
}

function Tool({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={({ pressed }) => [s.tool, pressed && { opacity: 0.7 }]}>
      <Text style={s.toolText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  stage: { borderRadius: 20, overflow: 'hidden', backgroundColor: '#E8EEF0' },
  tools: { position: 'absolute', right: 10, top: 10, gap: 8 },
  tool: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  toolText: { fontFamily: F.bold, fontSize: 20, color: HOME.ink },
  hint: { position: 'absolute', left: 12, bottom: 10, fontFamily: F.semibold, fontSize: 12, color: HOME.inkSoft },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontFamily: F.medium, fontSize: 13, color: HOME.ink },
  swatch: { width: 14, height: 14, borderRadius: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: HOME.cardBg },
  rowName: { flex: 1, fontFamily: F.semibold, fontSize: 14, color: HOME.ink },
  rowMeta: { fontFamily: F.medium, fontSize: 12.5, color: HOME.muted },
});
