import * as THREE from 'three';

export const GLOBE_RADIUS = 100;

export type GeoJsonGeometry =
  | { type: 'LineString'; coordinates: number[][] }
  | { type: 'MultiLineString'; coordinates: number[][][] }
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

export type GeoJsonFeatureCollection = {
  features?: Array<{ geometry?: GeoJsonGeometry | null }>;
};

/**
 * Convert geographic [lat, lng] (degrees) into 3D Cartesian coordinates on a sphere of radius `r`.
 */
export function latLngToVec3(lat: number, lng: number, r: number): THREE.Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lng + 180) * Math.PI) / 180;
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
}

/**
 * Convert a GeoJSON FeatureCollection of LineStrings / MultiLineStrings into a single
 * THREE.BufferGeometry for razor-sharp, resolution-independent 3D vector rendering at any zoom level.
 */
export function geoJsonLinesToGeometry(
  geojson: GeoJsonFeatureCollection,
  radius: number
): THREE.BufferGeometry {
  const positions: number[] = [];

  const pushRing = (coords: number[][]) => {
    for (let i = 0; i < coords.length - 1; i++) {
      const [lng1, lat1] = coords[i];
      const [lng2, lat2] = coords[i + 1];
      const v1 = latLngToVec3(lat1, lng1, radius);
      const v2 = latLngToVec3(lat2, lng2, radius);
      positions.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
    }
  };

  for (const feature of geojson.features || []) {
    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === 'LineString') {
      pushRing(geom.coordinates);
    } else if (geom.type === 'MultiLineString') {
      for (const line of geom.coordinates) pushRing(line);
    } else if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) pushRing(ring);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const ring of poly) pushRing(ring);
      }
    }
  }

  const buffer = new THREE.BufferGeometry();
  buffer.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return buffer;
}
