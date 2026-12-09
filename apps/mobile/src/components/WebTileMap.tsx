/**
 * Carte légère pour le web : tuiles IGN (ortho + cadastre) posées en Web Mercator, sans bibliothèque.
 * Gestes : glisser à un doigt (ou à la souris) pour déplacer, pincer à deux doigts (ou molette) pour zoomer.
 * Toucher bref : en vue large, rapproche la vue sur l'endroit touché ; de près (zoom ≥ PICK_ZOOM), choisit le point.
 * Sur mobile natif, l'écran utilise MapLibre (localiser.tsx) ; ce composant n'est importé que par localiser.web.tsx.
 */
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Text } from '@/components/AppText';
import { IGN_STYLE } from '@/lib/env';

const TILE = 256;
const MIN_ZOOM = 5;
const MAX_ZOOM = 19;
/** Au-delà de ce déplacement (px), le doigt fait glisser la carte au lieu de « toucher ». */
const TAP_SLOP = 8;
/** En dessous de ce zoom, un toucher rapproche la vue au lieu de choisir un point (trop imprécis). */
export const PICK_ZOOM = 14;

export interface MapView {
  lon: number;
  lat: number;
  /** Peut être fractionnaire (pincement) : les tuiles du zoom entier le plus proche sont mises à l'échelle. */
  zoom: number;
}

export const FRANCE_VIEW: MapView = { lon: 2.4, lat: 46.6, zoom: 5 };

const clampZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
const clampLat = (lat: number) => Math.max(-85, Math.min(85, lat));

// Web Mercator : coordonnées en pixels « monde » à un zoom (éventuellement fractionnaire).
function project(lon: number, lat: number, z: number): [number, number] {
  const n = TILE * 2 ** z;
  const r = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n];
}

function unproject(x: number, y: number, z: number): [number, number] {
  const n = TILE * 2 ** z;
  const lon = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return [lon, clampLat(lat)];
}

/** Point de l'écran (px, py) → lon/lat, pour une vue et une taille données. */
function screenToLonLat(v: MapView, w: number, h: number, px: number, py: number): [number, number] {
  const [cx, cy] = project(v.lon, v.lat, v.zoom);
  return unproject(cx - w / 2 + px, cy - h / 2 + py, v.zoom);
}

/** Change le zoom en gardant fixe le point du terrain situé sous (px, py). */
function zoomAround(v: MapView, zoom: number, w: number, h: number, px: number, py: number): MapView {
  const z = clampZoom(zoom);
  const [lon, lat] = screenToLonLat(v, w, h, px, py);
  const [ax, ay] = project(lon, lat, z);
  const [clon, clat] = unproject(ax - px + w / 2, ay - py + h / 2, z);
  return { lon: clon, lat: clat, zoom: z };
}

function panBy(v: MapView, dx: number, dy: number): MapView {
  const [cx, cy] = project(v.lon, v.lat, v.zoom);
  const [lon, lat] = unproject(cx - dx, cy - dy, v.zoom);
  return { ...v, lon, lat };
}

const tileUrl = (template: string, z: number, x: number, y: number) =>
  template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));

export function WebTileMap({
  view,
  onViewChange,
  point,
  onPick,
}: {
  view: MapView;
  onViewChange: (v: MapView) => void;
  point?: [number, number];
  onPick: (lon: number, lat: number) => void;
}) {
  const [size, setSize] = useState<{ w: number; h: number }>();
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  // Les gestes passent par les Pointer Events du DOM : refs pour toujours lire l'état le plus récent.
  // Sur le web, la ref d'une View est l'élément DOM.
  const surface = useRef<HTMLElement | null>(null);
  const latest = useRef({ view, size, onViewChange, onPick });
  latest.current = { view, size, onViewChange, onPick };

  useEffect(() => {
    const el = surface.current;
    if (!el || typeof el.addEventListener !== 'function') return;
    el.style.touchAction = 'none'; // le navigateur ne fait ni défiler ni zoomer la page sous la carte
    el.style.cursor = 'grab';

    const pointers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinched = false;
    let pinch: { dist: number; zoom: number } | undefined;

    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const twoFinger = () => {
      const [a, b] = [...pointers.values()];
      return { dist: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    };

    const down = (e: PointerEvent) => {
      el.setPointerCapture?.(e.pointerId);
      pointers.set(e.pointerId, local(e));
      if (pointers.size === 1) {
        moved = 0;
        pinched = false;
        el.style.cursor = 'grabbing';
      }
      if (pointers.size === 2) {
        pinched = true;
        pinch = { dist: twoFinger().dist, zoom: latest.current.view.zoom };
      }
    };

    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      const { size: sz, view: v, onViewChange: set } = latest.current;
      if (!prev || !sz) return;
      const p = local(e);
      if (pointers.size === 1) {
        const dx = p.x - prev.x;
        const dy = p.y - prev.y;
        moved += Math.abs(dx) + Math.abs(dy);
        pointers.set(e.pointerId, p);
        if (moved > TAP_SLOP) set(panBy(v, dx, dy));
      } else if (pointers.size === 2 && pinch) {
        const before = twoFinger();
        pointers.set(e.pointerId, p);
        const after = twoFinger();
        // Déplacement du milieu des deux doigts + changement d'écart → déplacement + zoom.
        const panned = panBy(v, after.mx - before.mx, after.my - before.my);
        const zoom = pinch.zoom + Math.log2(after.dist / Math.max(1, pinch.dist));
        set(zoomAround(panned, zoom, sz.w, sz.h, after.mx, after.my));
      }
    };

    const up = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = undefined;
      if (pointers.size > 0) return;
      el.style.cursor = 'grab';
      const { size: sz, view: v, onViewChange: set, onPick: pick } = latest.current;
      if (!p || !sz || pinched || moved > TAP_SLOP || e.type === 'pointercancel') return;
      // Toucher bref
      const [lon, lat] = screenToLonLat(v, sz.w, sz.h, p.x, p.y);
      if (v.zoom < PICK_ZOOM) set(zoomAround(v, Math.min(PICK_ZOOM + 2, Math.round(v.zoom) + 4), sz.w, sz.h, p.x, p.y));
      else pick(lon, lat);
    };

    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const { size: sz, view: v, onViewChange: set } = latest.current;
      if (!sz) return;
      const p = { x: e.clientX - el.getBoundingClientRect().left, y: e.clientY - el.getBoundingClientRect().top };
      set(zoomAround(v, v.zoom - e.deltaY / 300, sz.w, sz.h, p.x, p.y));
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('wheel', wheel);
    };
  }, []);

  // Tuiles du zoom entier le plus proche, mises à l'échelle pour le zoom fractionnaire.
  const tz = Math.round(view.zoom);
  const scale = 2 ** (view.zoom - tz);
  const ts = TILE * scale;
  const [cx, cy] = project(view.lon, view.lat, view.zoom);
  const tiles: { key: string; left: number; top: number; ortho: string; cadastre?: string }[] = [];
  if (size) {
    const x0 = cx - size.w / 2;
    const y0 = cy - size.h / 2;
    const max = 2 ** tz;
    for (let ty = Math.floor(y0 / ts); ty <= Math.floor((y0 + size.h) / ts); ty++) {
      if (ty < 0 || ty >= max) continue;
      for (let tx = Math.floor(x0 / ts); tx <= Math.floor((x0 + size.w) / ts); tx++) {
        const wx = ((tx % max) + max) % max;
        tiles.push({
          key: `${tz}/${tx}/${ty}`,
          left: tx * ts - x0,
          top: ty * ts - y0,
          ortho: tileUrl(IGN_STYLE.sources.ortho.tiles[0], tz, wx, ty),
          cadastre: tz >= 15 ? tileUrl(IGN_STYLE.sources.cadastre.tiles[0], tz, wx, ty) : undefined,
        });
      }
    }
  }

  const zoomBy = (d: number) =>
    onViewChange(size ? zoomAround(view, Math.round(view.zoom) + d, size.w, size.h, size.w / 2, size.h / 2) : { ...view, zoom: clampZoom(view.zoom + d) });

  let pin: { left: number; top: number } | undefined;
  if (point && size) {
    const [px, py] = project(point[0], point[1], view.zoom);
    pin = { left: px - cx + size.w / 2, top: py - cy + size.h / 2 };
  }

  // +1 px évite les fines lignes entre tuiles mises à l'échelle.
  const tileBox = { width: ts + 1, height: ts + 1 };

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <View ref={surface as never} style={StyleSheet.absoluteFill} accessibilityLabel="Carte : toucher pour choisir l’emplacement, glisser pour déplacer">
        {tiles.map((t) => (
          <View key={t.key} style={[styles.tile, tileBox, { left: t.left, top: t.top }]} pointerEvents="none">
            <Image source={{ uri: t.ortho }} style={tileBox} />
            {t.cadastre ? <Image source={{ uri: t.cadastre }} style={[tileBox, StyleSheet.absoluteFill]} /> : null}
          </View>
        ))}
        {pin ? <View pointerEvents="none" style={[styles.pin, { left: pin.left - 11, top: pin.top - 11 }]} /> : null}
      </View>
      <View style={styles.zoom}>
        <Pressable style={styles.zoomBtn} onPress={() => zoomBy(1)} accessibilityLabel="Zoomer">
          <Text style={styles.zoomText}>+</Text>
        </Pressable>
        <Pressable style={styles.zoomBtn} onPress={() => zoomBy(-1)} accessibilityLabel="Dézoomer">
          <Text style={styles.zoomText}>−</Text>
        </Pressable>
      </View>
      <Text style={styles.hint} pointerEvents="none">
        {view.zoom < PICK_ZOOM ? 'Glissez, pincez, ou touchez pour vous rapprocher' : 'Touchez l’endroit du prélèvement'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, overflow: 'hidden', backgroundColor: '#7d8f5a' },
  tile: { position: 'absolute' },
  pin: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: '#c0392b', borderWidth: 3, borderColor: '#fff' },
  zoom: { position: 'absolute', top: 10, right: 10, gap: 8 },
  zoomBtn: { width: 44, height: 44, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  zoomText: { fontSize: 24, fontWeight: '800', color: '#2f6b3a' },
  hint: { position: 'absolute', top: 10, left: 10, right: 64, alignSelf: 'flex-start', backgroundColor: 'rgba(0,0,0,0.55)', color: '#fff', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, fontSize: 13 },
});
