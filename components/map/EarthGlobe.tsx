"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CityData } from '../../types/city';
import { getDynamicColors, createDenseGaussianGradient } from '../../utils/colorScales';
import { formatEuroRange, formatDeltaRange } from '../../utils/formatRange';

export type EarthGlobeProps = {
    cities: CityData[];
    visibleCities: CityData[];
    clickableCities?: CityData[];
    baselineCity: CityData;
    selectedCity: CityData | null;
    hoveredCity?: CityData | null;
    onHoverCity?: (city: CityData | null) => void;
    onSelectCity: (city: CityData | null) => void;
    isOnboarded: boolean;
    targetCenter?: { lng: number; lat: number };
    minSavings: number;
    maxSavings: number;
    roleKey: string;
    isNomadMode: boolean;
    arbitrationCityId: string;
    onReady?: () => void;
};

const GLOBE_RADIUS = 100;

/**
 * Convert geographic [lat, lng] (degrees) into 3D Cartesian coordinates on a sphere of radius `r`.
 */
function latLngToVec3(lat: number, lng: number, r: number): THREE.Vector3 {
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
function geoJsonLinesToGeometry(geojson: any, radius: number): THREE.BufferGeometry {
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

const ATMOSPHERE_VERTEX = `
varying vec3 vNormal;
varying vec3 vPositionVector;
void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vPositionVector = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
}
`;

const ATMOSPHERE_FRAGMENT = `
varying vec3 vNormal;
varying vec3 vPositionVector;
void main() {
    float rim = 1.0 - max(0.0, dot(vNormal, vPositionVector));
    float intensity = pow(rim, 3.0) * 1.15;
    vec3 innerColor = vec3(0.32, 0.58, 0.96);
    vec3 outerColor = vec3(0.80, 0.90, 1.0);
    vec3 col = mix(innerColor, outerColor, pow(rim, 2.0));
    gl_FragColor = vec4(col, intensity * 0.78);
}
`;

const OUTER_HALO_VERTEX = `
varying vec3 vNormal;
void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const OUTER_HALO_FRAGMENT = `
varying vec3 vNormal;
void main() {
    float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 2.6);
    vec3 haloColor = vec3(0.24, 0.50, 0.92);
    gl_FragColor = vec4(haloColor, max(0.0, intensity * 0.65));
}
`;

// ── Memoized Single City Marker Component (Prevents Re-rendering all 200 items on hover) ──
type CityMarkerProps = {
    city: CityData;
    isVisible: boolean;
    isClickable: boolean;
    isOnboarded: boolean;
    isHovered: boolean;
    isSelected: boolean;
    isBaseline: boolean;
    isAnchor: boolean;
    savingsVal: number;
    savingsBand?: [number, number];
    baselineSavings: number;
    baselineBand?: [number, number];
    baselineCityName: string;
    rankRatio: number;
    minSavings: number;
    maxSavings: number;
    visibleCount: number;
    isNomadMode: boolean;
    arbitrationCityId: string;
    onHover: (city: CityData) => void;
    onLeave: () => void;
    onClick: (city: CityData) => void;
    markerRef: (el: HTMLDivElement | null) => void;
};

const CityMarker = memo(function CityMarker({
    city,
    isVisible,
    isClickable,
    isOnboarded,
    isHovered,
    isSelected,
    isBaseline,
    isAnchor,
    savingsVal,
    savingsBand,
    baselineSavings,
    baselineBand,
    baselineCityName,
    rankRatio,
    minSavings,
    maxSavings,
    visibleCount,
    isNomadMode,
    arbitrationCityId,
    onHover,
    onLeave,
    onClick,
    markerRef,
}: CityMarkerProps) {
    const baseColors = getDynamicColors(
        savingsVal,
        minSavings,
        maxSavings,
        visibleCount,
        rankRatio
    );

    const isSleeper = !!city.isUnderdog;

    // All markers have a clean, uniform visual presence in resting phase;
    // when a region is selected in Area Scope (`isVisible`), it glows up relative to what's kept.
    // Sleeper cities preserve their gentle champagne marker dot (#f3e4ae, ~10% less vibrant for seamless harmony with standard dots).
    const coreColor =
        isAnchor || isSelected || isHovered
            ? '#ffffff'
            : isSleeper
            ? '#f3e4ae'
            : isVisible
            ? baseColors.core
            : 'hsla(212, 45%, 72%, 0.78)';

    const anchorGlow = useMemo(
        () => createDenseGaussianGradient(0.76, 88, 95, true),
        []
    );

    // Only cities in the active continent scope (or anchor/hovered/selected) emit the radial orb halo
    const showOrbGlow = isVisible || isAnchor || isHovered || isSelected;
    const glowBg = isAnchor ? anchorGlow : showOrbGlow ? baseColors.glow : 'none';

    // Deterministic asynchronous pulse so all cities breathe naturally with organic offset rhythms
    const pulseDelay = useMemo(() => {
        const hash = Math.abs(Math.sin(city.lat * 12.9898 + city.lng * 78.233) * 43758.5453);
        return -Number(((hash % 4600) / 1000).toFixed(2));
    }, [city.lat, city.lng]);

    const pulseDuration = useMemo(() => {
        const hash = Math.abs(Math.cos(city.lat * 37.1 + city.lng * 19.3));
        return Number((4.0 + (hash % 1.8)).toFixed(2));
    }, [city.lat, city.lng]);

    const nodeOpacity = !isClickable
        ? 0
        : isOnboarded
        ? isVisible || isHovered || isSelected || isBaseline
            ? 1
            : 0.82 // Clean, legible resting phase for unselected regions
        : rankRatio >= 0.48
        ? 0.55
        : 0.22;

    // All markers are equally big on the map in resting phase (6px), expanding to 9px on hover/select
    const coreSize = isOnboarded ? (isHovered || isSelected ? 9 : 6) : 5;

    // Subtle, elegant soft champagne accent ring (~10% less vibrant to blend seamlessly into the map)
    const sleeperRingShadow =
        '0 0 0 0.5px rgba(243, 226, 170, 0.55), 0 0 4px rgba(243, 226, 170, 0.18)';

    const difference = savingsVal - baselineSavings;

    return (
        <div
            ref={markerRef}
            style={{
                opacity: nodeOpacity,
                zIndex:
                    isHovered || isSelected
                        ? 40
                        : isVisible
                        ? Math.round(rankRatio * 20) + 5
                        : isSleeper
                        ? 4
                        : 1,
                willChange: 'transform',
            }}
            className="pointer-events-none absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2"
        >
            <div className="pointer-events-none relative flex h-32 w-32 items-center justify-center">
                {/* Radial Glow Halo: 22-stop dense Gaussian falloff with organic breathing life (Active Scope Only) */}
                {showOrbGlow && glowBg !== 'none' && baseColors.glowMultiplier > 0 && (
                    <div
                        className="pointer-events-none absolute inset-0 flex items-center justify-center"
                        style={{
                            // For sleepers, mask strictly the exact physical boundary of the 6px marker (radius 3px).
                            // Placed on this unscaled wrapper so the cutout never expands with glow scale,
                            // eliminating any dark/transparent donut around the marker.
                            maskImage: isSleeper
                                ? 'radial-gradient(circle at center, transparent 0px, transparent 3px, black 3.8px)'
                                : undefined,
                            WebkitMaskImage: isSleeper
                                ? 'radial-gradient(circle at center, transparent 0px, transparent 3px, black 3.8px)'
                                : undefined,
                        }}
                    >
                        <div
                            className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-out"
                            style={{
                                transform: `scale(${
                                    (isOnboarded ? 1.0 : 0.45) *
                                    (isVisible ? (baseColors.glowMultiplier ?? 1) : 0.75) *
                                    (isHovered || isSelected ? 1.35 : 1)
                                })`,
                            }}
                        >
                            <div
                                className="pointer-events-none h-full w-full rounded-full animate-orb-breathe"
                                style={{
                                    background: glowBg,
                                    filter: 'blur(2px)',
                                    WebkitFilter: 'blur(2px)',
                                    animationDuration: `${pulseDuration}s`,
                                    animationDelay: `${pulseDelay}s`,
                                }}
                            />
                        </div>
                    </div>
                )}

                {/* Tight Interactive Hitbox Around City Bulb — All Clickable Cities on the Planet */}
                <div
                    style={{
                        pointerEvents: isOnboarded && isClickable ? 'auto' : 'none',
                    }}
                    onMouseEnter={() => onHover(city)}
                    onMouseLeave={onLeave}
                    onClick={(e) => {
                        e.stopPropagation();
                        onClick(city);
                    }}
                    className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full cursor-pointer"
                >
                    {/* City Core Dot + Subtle Warm-Gold Ring for Purchasing Power Sleepers */}
                    <div
                        className={`rounded-full transition-all duration-300 ${
                            isBaseline ? 'ring-2 ring-white/95 ring-offset-2 ring-offset-slate-950' : ''
                        }`}
                        style={{
                            width: `${coreSize}px`,
                            height: `${coreSize}px`,
                            backgroundColor: coreColor,
                            boxShadow:
                                isHovered || isSelected
                                    ? '0 0 12px rgba(255, 255, 255, 0.95), 0 0 24px rgba(147, 197, 253, 0.85), 0 0 40px rgba(96, 165, 250, 0.6)'
                                    : isSleeper
                                    ? sleeperRingShadow
                                    : isVisible
                                    ? baseColors.coreShadow
                                    : 'none',
                        }}
                    />
                </div>

                {/* Atlas Glass Tooltip: ONLY rendered in the DOM when this specific marker is actively hovered */}
                {isOnboarded && isHovered && (
                    <div className="pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 rounded-xl bg-slate-950/80 border border-white/20 backdrop-blur-md px-3.5 py-2 shadow-[0_12px_36px_rgba(0,0,0,0.7)] whitespace-nowrap z-50">
                        <div className="flex items-center gap-2.5">
                            <span className="font-sans text-xs font-semibold text-white">
                                {city.name} ({city.countryCode})
                            </span>
                            <span className="font-mono text-[11px] text-blue-200/90">
                                {formatEuroRange(savingsBand, savingsVal, { compact: true })}/mo kept
                            </span>
                        </div>
                        {city.isUnderdog && (
                            <div className="mt-0.5 text-[10px] text-amber-200/90 font-medium">
                                ★ Sleeper · High Purchasing Power
                            </div>
                        )}
                        <div className="mt-0.5 font-mono text-[10px] text-slate-300">
                            {isNomadMode && arbitrationCityId
                                ? city.isArbitrageBase
                                    ? 'Anchor Hub'
                                    : `Net Kept: ${formatEuroRange(savingsBand, savingsVal, {
                                          compact: true,
                                      })}/mo`
                                : isBaseline
                                ? 'Baseline City'
                                : difference === 0
                                ? 'Same ballpark as Baseline'
                                : `${formatDeltaRange(
                                      savingsBand,
                                      baselineBand,
                                      savingsVal,
                                      baselineSavings,
                                      true
                                  )}/mo vs ${baselineCityName}`}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
});

type City3DItem = {
    name: string;
    localPos: THREE.Vector3;
    surfaceNormal: THREE.Vector3;
};

export const EarthGlobe = memo(function EarthGlobe({
    cities,
    visibleCities,
    clickableCities,
    baselineCity,
    selectedCity,
    hoveredCity: externalHoveredCity,
    onHoverCity,
    onSelectCity,
    isOnboarded,
    targetCenter,
    minSavings,
    maxSavings,
    roleKey,
    isNomadMode,
    arbitrationCityId,
    onReady,
}: EarthGlobeProps) {
    const rootRef = useRef<HTMLDivElement>(null);
    const mountRef = useRef<HTMLDivElement>(null);
    const markerRefs = useRef<Record<string, HTMLDivElement | null>>({});

    // Internalized hover state so mouse sweeps never trigger re-renders in MapView
    const [internalHoveredCity, setInternalHoveredCity] = useState<CityData | null>(null);
    const activeHoveredCity = externalHoveredCity !== undefined ? externalHoveredCity : internalHoveredCity;

    // Precompute 3D position & surface normal ONCE per city — eliminates 12,000+ vector allocations/sec in animate()
    const city3DList = useMemo(() => {
        return cities.map((city): City3DItem => {
            const localPos = latLngToVec3(city.lat, city.lng, GLOBE_RADIUS * 1.003);
            const surfaceNormal = localPos.clone().normalize();
            return {
                name: city.name,
                localPos,
                surfaceNormal,
            };
        });
    }, [cities]);

    const city3DListRef = useRef(city3DList);
    city3DListRef.current = city3DList;

    // Visible (glowing scope) lookup map for O(1) checks
    const visibleSet = useMemo(() => {
        const set = new Set<string>();
        for (const c of visibleCities) set.add(c.name);
        return set;
    }, [visibleCities]);

    // Clickable lookup map (all cities on the planet passing numeric/sleeper filters)
    const clickableSet = useMemo(() => {
        const list = clickableCities ?? cities;
        const set = new Set<string>();
        for (const c of list) set.add(c.name);
        return set;
    }, [clickableCities, cities]);

    // Precompute percentile rank (0..1) per city so the bottom 50% recede and top hubs pop dramatically
    const rankRatioMap = useMemo(() => {
        const sorted = [...visibleCities].sort(
            (a, b) => (a.savings[roleKey] ?? 0) - (b.savings[roleKey] ?? 0)
        );
        const map: Record<string, number> = {};
        const denom = Math.max(1, sorted.length - 1);
        sorted.forEach((city, idx) => {
            map[city.name] = idx / denom;
        });
        return map;
    }, [visibleCities, roleKey]);

    const cameraStateRef = useRef({
        lat: 58,
        lng: 12,
        distance: 235,
        centerYOffset: -62,
        centerXOffset: 0,
        targetLat: 58,
        targetLng: 12,
        targetDistance: 235,
        targetCenterYOffset: -62,
        targetCenterXOffset: 0,
        isDragging: false,
        dragMoved: false,
        downX: 0,
        downY: 0,
        downTime: 0,
        maxDragDist: 0,
        prevX: 0,
        prevY: 0,
        velLat: 0,
        velLng: 0,
    });

    const isOnboardedRef = useRef(isOnboarded);
    isOnboardedRef.current = isOnboarded;

    const hoveredCityRef = useRef(activeHoveredCity);
    hoveredCityRef.current = activeHoveredCity;

    const onReadyRef = useRef(onReady);
    onReadyRef.current = onReady;

    const prevTargetCenterRef = useRef<{ lat: number; lng: number } | undefined>(undefined);

    useEffect(() => {
        const s = cameraStateRef.current;
        if (!isOnboarded) {
            s.targetLat = 52;
            s.targetDistance = 225;
            s.targetCenterYOffset = -58;
            s.targetCenterXOffset = 0;
            prevTargetCenterRef.current = undefined;
            return;
        }

        // Only rotate camera if targetCenter has actually changed to a new coordinate
        if (
            targetCenter &&
            (prevTargetCenterRef.current?.lat !== targetCenter.lat ||
                prevTargetCenterRef.current?.lng !== targetCenter.lng)
        ) {
            prevTargetCenterRef.current = { lat: targetCenter.lat, lng: targetCenter.lng };
            s.targetLat = targetCenter.lat;

            // Shortest angular longitude path from current position to avoid full-circle spins
            const currentLngNorm = ((s.lng % 360) + 360) % 360;
            const targetLngNorm = ((targetCenter.lng % 360) + 360) % 360;
            let diff = targetLngNorm - currentLngNorm;
            if (diff > 180) diff -= 360;
            if (diff < -180) diff += 360;
            s.targetLng = s.lng + diff;

            s.velLng = 0;
            s.velLat = 0;
            s.targetCenterYOffset = 0;
        }

        s.targetCenterXOffset = selectedCity ? 4 : -8;
    }, [isOnboarded, targetCenter, selectedCity]);

    useEffect(() => {
        const container = mountRef.current;
        if (!container) return;

        // 1. Scene & Camera
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(
            38,
            container.clientWidth / container.clientHeight,
            1,
            2000
        );

        // 2. Renderer
        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        container.appendChild(renderer.domElement);

        // 3. Starfield background
        const starsGeo = new THREE.BufferGeometry();
        const starCount = 1400;
        const starPositions = new Float32Array(starCount * 3);
        const starColors = new Float32Array(starCount * 3);

        for (let i = 0; i < starCount; i++) {
            const r = 600 + Math.random() * 650;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
            starPositions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            starPositions[i * 3 + 2] = r * Math.cos(phi);

            const brightness = 0.55 + Math.random() * 0.45;
            starColors[i * 3] = brightness * 0.9;
            starColors[i * 3 + 1] = brightness * 0.95;
            starColors[i * 3 + 2] = brightness;
        }
        starsGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
        starsGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
        const starsMat = new THREE.PointsMaterial({
            size: 1.35,
            vertexColors: true,
            transparent: true,
            opacity: 0.72,
            sizeAttenuation: true,
        });
        const starField = new THREE.Points(starsGeo, starsMat);
        scene.add(starField);

        // 4. Globe Group
        const globeGroup = new THREE.Group();
        scene.add(globeGroup);

        const loader = new THREE.TextureLoader();
        let loadedCount = 0;
        const checkLoaded = () => {
            loadedCount += 1;
            if (loadedCount >= 2 && onReadyRef.current) onReadyRef.current();
        };

        const dayTexture = loader.load('/textures/earth-blue-marble-8k.webp', checkLoaded);
        const specTexture = loader.load('/textures/earth-water-4k.webp', checkLoaded);

        dayTexture.colorSpace = THREE.SRGBColorSpace;
        const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
        dayTexture.anisotropy = maxAnisotropy;
        dayTexture.minFilter = THREE.LinearMipmapLinearFilter;
        dayTexture.magFilter = THREE.LinearFilter;

        // Main Earth Sphere
        const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 128, 128);
        const earthMat = new THREE.MeshPhongMaterial({
            map: dayTexture,
            specularMap: specTexture,
            color: new THREE.Color('#cbd5e1'),
            specular: new THREE.Color('#1e3a8a'),
            shininess: 14,
        });
        const earthMesh = new THREE.Mesh(earthGeo, earthMat);
        globeGroup.add(earthMesh);

        // Lat/Lng Graticule Grid
        const graticulePositions: number[] = [];
        const graticuleRadius = GLOBE_RADIUS * 1.0008;
        for (let lat = -60; lat <= 75; lat += 15) {
            for (let lng = -180; lng < 180; lng += 2) {
                const v1 = latLngToVec3(lat, lng, graticuleRadius);
                const v2 = latLngToVec3(lat, lng + 2, graticuleRadius);
                graticulePositions.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
            }
        }
        for (let lng = -180; lng < 180; lng += 15) {
            for (let lat = -75; lat < 75; lat += 2) {
                const v1 = latLngToVec3(lat, lng, graticuleRadius);
                const v2 = latLngToVec3(lat + 2, lng, graticuleRadius);
                graticulePositions.push(v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
            }
        }
        const graticuleGeo = new THREE.BufferGeometry();
        graticuleGeo.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(graticulePositions, 3)
        );
        const graticuleMat = new THREE.LineBasicMaterial({
            color: 0x93c5fd,
            transparent: true,
            opacity: 0.045,
            depthWrite: false,
        });
        const graticuleMesh = new THREE.LineSegments(graticuleGeo, graticuleMat);
        globeGroup.add(graticuleMesh);

        // Vector Coastlines & Country Borders (50m Base + Smooth Zoom-In 10m HD Cross-Fade)
        let coastlineMat: THREE.LineBasicMaterial | null = null;
        let coastline50mLines: THREE.LineSegments | null = null;
        let bordersMat: THREE.LineBasicMaterial | null = null;
        let borders50mLines: THREE.LineSegments | null = null;

        fetch('/textures/coastline-50m.geojson')
            .then((r) => r.json())
            .then((geojson) => {
                if (isDisposed) return;
                const geom = geoJsonLinesToGeometry(geojson, GLOBE_RADIUS * 1.0015);
                coastlineMat = new THREE.LineBasicMaterial({
                    color: 0x93c5fd,
                    transparent: true,
                    opacity: 0.28,
                    depthWrite: false,
                });
                coastline50mLines = new THREE.LineSegments(geom, coastlineMat);
                globeGroup.add(coastline50mLines);
            })
            .catch(() => {});

        fetch('/textures/borders-50m.geojson')
            .then((r) => r.json())
            .then((geojson) => {
                if (isDisposed) return;
                const geom = geoJsonLinesToGeometry(geojson, GLOBE_RADIUS * 1.0014);
                bordersMat = new THREE.LineBasicMaterial({
                    color: 0xbfdbfe,
                    transparent: true,
                    opacity: 0.14,
                    depthWrite: false,
                });
                borders50mLines = new THREE.LineSegments(geom, bordersMat);
                globeGroup.add(borders50mLines);
            })
            .catch(() => {});

        // Progressive Zoom-In HD Layer (8K Color-Matched Surface + 1:10m Ultra-Crisp Vectors)
        // Keeps the exact same darkness and color tone while smoothly cross-fading in higher definition on zoom.
        let isDisposed = false;
        let hdTriggered = false;
        let hdVectorsReady = false;
        let hdVectorBlend = 0;
        let coastline10mMat: THREE.LineBasicMaterial | null = null;
        let coastline10mLines: THREE.LineSegments | null = null;
        let borders10mMat: THREE.LineBasicMaterial | null = null;
        let borders10mLines: THREE.LineSegments | null = null;

        const triggerHdUpgrade = () => {
            if (hdTriggered || isDisposed) return;
            hdTriggered = true;

            // Load 1:10m Ultra-Crisp Vector Coastlines & Borders for zoomed-in regional views
            Promise.all([
                fetch('/textures/coastline-10m.geojson').then((r) => r.json()),
                fetch('/textures/borders-10m.geojson').then((r) => r.json()),
            ])
                .then(([coast10mJson, borders10mJson]) => {
                    if (isDisposed) return;
                    const coastGeom = geoJsonLinesToGeometry(coast10mJson, GLOBE_RADIUS * 1.00155);
                    coastline10mMat = new THREE.LineBasicMaterial({
                        color: 0x93c5fd,
                        transparent: true,
                        opacity: 0,
                        depthWrite: false,
                    });
                    coastline10mLines = new THREE.LineSegments(coastGeom, coastline10mMat);
                    coastline10mLines.visible = false;
                    globeGroup.add(coastline10mLines);

                    const borderGeom = geoJsonLinesToGeometry(borders10mJson, GLOBE_RADIUS * 1.00145);
                    borders10mMat = new THREE.LineBasicMaterial({
                        color: 0xbfdbfe,
                        transparent: true,
                        opacity: 0,
                        depthWrite: false,
                    });
                    borders10mLines = new THREE.LineSegments(borderGeom, borders10mMat);
                    borders10mLines.visible = false;
                    globeGroup.add(borders10mLines);

                    hdVectorsReady = true;
                })
                .catch(() => {});
        };

        // Inner Fresnel Atmosphere Rim
        const atmosGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.018, 96, 96);
        const atmosMat = new THREE.ShaderMaterial({
            vertexShader: ATMOSPHERE_VERTEX,
            fragmentShader: ATMOSPHERE_FRAGMENT,
            blending: THREE.AdditiveBlending,
            side: THREE.FrontSide,
            transparent: true,
            depthWrite: false,
        });
        const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
        globeGroup.add(atmosMesh);

        // Outer Backside Atmospheric Halo
        const haloGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.14, 64, 64);
        const haloMat = new THREE.ShaderMaterial({
            vertexShader: OUTER_HALO_VERTEX,
            fragmentShader: OUTER_HALO_FRAGMENT,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
        });
        const haloMesh = new THREE.Mesh(haloGeo, haloMat);
        globeGroup.add(haloMesh);

        // 5. Lighting (Camera-Relative Key Light for Globally Balanced Illumination)
        scene.add(camera);

        const ambientLight = new THREE.AmbientLight(0x93c5fd, 0.65);
        scene.add(ambientLight);

        // Muted 50% Key Sun Light locked to camera upper-left:
        // Ensures America, Australia, Europe, etc. all share identical, balanced cinematic lighting
        const sunLight = new THREE.DirectionalLight(0xf8fafc, 0.95);
        sunLight.position.set(-120, 140, 60);
        sunLight.target.position.set(0, 0, -200);
        camera.add(sunLight);
        camera.add(sunLight.target);

        // Subtle cyan rim accent on the opposing lower-right horizon
        const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.65);
        rimLight.position.set(140, -100, -180);
        rimLight.target.position.set(0, 0, -200);
        camera.add(rimLight);
        camera.add(rimLight.target);

        // 6. Interaction Handlers
        const interactionEl: HTMLElement = rootRef.current ?? renderer.domElement;
        const activePointers = new Map<number, { x: number; y: number }>();
        let prevPinchDist: number | null = null;

        const onPointerDown = (e: PointerEvent) => {
            if (!isOnboardedRef.current) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            const s = cameraStateRef.current;
            s.isDragging = true;
            s.dragMoved = false;
            s.downX = e.clientX;
            s.downY = e.clientY;
            s.downTime = performance.now();
            s.maxDragDist = 0;
            s.prevX = e.clientX;
            s.prevY = e.clientY;
            s.velLat = 0;
            s.velLng = 0;
        };

        const onPointerMove = (e: PointerEvent) => {
            if (!isOnboardedRef.current) return;
            if (activePointers.has(e.pointerId)) {
                activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }

            if (activePointers.size === 2) {
                const pts = Array.from(activePointers.values());
                const curDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
                if (prevPinchDist !== null && prevPinchDist > 0) {
                    const diff = prevPinchDist - curDist;
                    const s = cameraStateRef.current;
                    const pinchFactor = Math.min(0.15, Math.max(-0.15, diff * 0.006));
                    s.targetDistance = Math.max(130, Math.min(460, s.targetDistance * (1 + pinchFactor)));
                }
                prevPinchDist = curDist;
                return;
            }

            const s = cameraStateRef.current;
            if (!s.isDragging) return;
            const dx = e.clientX - s.prevX;
            const dy = e.clientY - s.prevY;

            const totalDist = Math.hypot(e.clientX - s.downX, e.clientY - s.downY);
            if (totalDist > s.maxDragDist) s.maxDragDist = totalDist;
            if (s.maxDragDist > 4) s.dragMoved = true;

            const zoomFactor = (s.distance - GLOBE_RADIUS) / 130;
            const speed = 0.22 * Math.max(0.25, zoomFactor);

            s.velLng = -dx * speed;
            s.velLat = dy * speed;

            s.targetLng += s.velLng;
            s.targetLat = Math.max(-85, Math.min(85, s.targetLat + s.velLat));

            s.prevX = e.clientX;
            s.prevY = e.clientY;
        };

        const onPointerUp = (e: PointerEvent) => {
            activePointers.delete(e.pointerId);
            if (activePointers.size < 2) prevPinchDist = null;
            if (activePointers.size === 0) {
                cameraStateRef.current.isDragging = false;
            }
        };

        const onPointerCancel = (e: PointerEvent) => {
            activePointers.delete(e.pointerId);
            if (activePointers.size < 2) prevPinchDist = null;
            if (activePointers.size === 0) {
                cameraStateRef.current.isDragging = false;
            }
        };

        const applyWheelZoom = (e: WheelEvent) => {
            if (!isOnboardedRef.current) return;
            const s = cameraStateRef.current;

            let dy = e.deltaY;
            if (e.deltaMode === 1) {
                dy *= 24;
            } else if (e.deltaMode === 2) {
                dy *= 100;
            }

            const isPinch = e.ctrlKey;
            const sensitivity = isPinch ? 0.0055 : 0.0022;
            const rawFactor = dy * sensitivity;
            const factor = Math.min(0.18, Math.max(-0.18, rawFactor));

            const nextDistance = s.targetDistance * (1 + factor);
            // Minimum distance 130 gives sharp regional view; maximum 460 gives full space view of entire globe
            s.targetDistance = Math.max(130, Math.min(460, nextDistance));
        };

        const onWheel = (e: WheelEvent) => {
            if (!isOnboardedRef.current) return;
            e.preventDefault();
            applyWheelZoom(e);
        };

        const onWindowWheel = (e: WheelEvent) => {
            if (e.ctrlKey) {
                e.preventDefault();
                if (!interactionEl.contains(e.target as Node)) {
                    applyWheelZoom(e);
                }
            }
        };

        interactionEl.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('pointermove', onPointerMove);
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerCancel);
        interactionEl.addEventListener('wheel', onWheel, { passive: false });
        window.addEventListener('wheel', onWindowWheel, { passive: false });

        // 7. Resize Observer
        const handleResize = () => {
            if (!container) return;
            camera.aspect = container.clientWidth / container.clientHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(container.clientWidth, container.clientHeight);
        };
        window.addEventListener('resize', handleResize);

        // 8. High-Performance Zero-Allocation Animation Loop
        let rafId: number;
        let lastTime = performance.now();
        const tempVec = new THREE.Vector3();
        const camToCenter = new THREE.Vector3();
        const camOffset = new THREE.Vector3();
        const visibilityState: Record<string, boolean> = {};

        const animate = (currentTime: number = performance.now()) => {
            rafId = requestAnimationFrame(animate);
            const dt = Math.min(32, Math.max(8, currentTime - lastTime));
            lastTime = currentTime;
            const timeScale = dt / 16.67;

            const s = cameraStateRef.current;

            if (!isOnboardedRef.current) {
                s.targetLng += 0.032 * timeScale;
            } else if (!s.isDragging) {
                s.velLng *= 0.92;
                s.velLat *= 0.92;
                s.targetLng += s.velLng;
                s.targetLat = Math.max(-85, Math.min(85, s.targetLat + s.velLat));

                const isHovering = !!hoveredCityRef.current;
                if (!isHovering) {
                    s.targetLng += 0.0055 * timeScale;
                }
            }

            const lerpFactor = isOnboardedRef.current ? 0.055 : 0.04;
            const distLerp = isOnboardedRef.current ? 0.085 : 0.04;
            s.lat += (s.targetLat - s.lat) * lerpFactor;
            s.lng += (s.targetLng - s.lng) * lerpFactor;
            s.distance += (s.targetDistance - s.distance) * distLerp;
            s.centerYOffset += (s.targetCenterYOffset - s.centerYOffset) * lerpFactor;
            s.centerXOffset += (s.targetCenterXOffset - s.centerXOffset) * lerpFactor;

            const zoomProximity = Math.max(0, Math.min(1, (220 - s.distance) / 70));
            const baseCoastOpacity = 0.14 + zoomProximity * 0.34;
            const baseBorderOpacity = 0.06 + zoomProximity * 0.22;

            // Trigger lazy HD download as soon as the user zooms into a region (e.g. Europe)
            if (isOnboardedRef.current && !hdTriggered && (s.distance < 218 || s.targetDistance < 218)) {
                triggerHdUpgrade();
            }

            // Smooth cross-fade factor (0 when zoomed out, 1 when zoomed in)
            const desiredHdFactor = Math.max(0, Math.min(1, (210 - s.distance) / 55));
            const blendLerp = Math.min(1, 0.045 * timeScale);

            // Smooth cross-fade from 50m coastlines/borders to 10m HD coastlines/borders as user zooms in
            const targetVector = hdVectorsReady ? desiredHdFactor : 0;
            hdVectorBlend += (targetVector - hdVectorBlend) * blendLerp;

            if (coastlineMat) coastlineMat.opacity = baseCoastOpacity * (1 - hdVectorBlend);
            if (coastline50mLines) coastline50mLines.visible = 1 - hdVectorBlend > 0.004;
            if (bordersMat) bordersMat.opacity = baseBorderOpacity * (1 - hdVectorBlend);
            if (borders50mLines) borders50mLines.visible = 1 - hdVectorBlend > 0.004;

            if (coastline10mMat && coastline10mLines) {
                coastline10mLines.visible = hdVectorBlend > 0.004;
                coastline10mMat.opacity = baseCoastOpacity * hdVectorBlend;
            }
            if (borders10mMat && borders10mLines) {
                borders10mLines.visible = hdVectorBlend > 0.004;
                borders10mMat.opacity = baseBorderOpacity * hdVectorBlend;
            }

            globeGroup.position.set(s.centerXOffset, s.centerYOffset, 0);

            // Compute camera offset with zero vector allocations
            const phi = ((90 - s.lat) * Math.PI) / 180;
            const theta = ((s.lng + 180) * Math.PI) / 180;
            camOffset.set(
                -s.distance * Math.sin(phi) * Math.cos(theta),
                s.distance * Math.cos(phi),
                s.distance * Math.sin(phi) * Math.sin(theta)
            );
            camera.position.copy(globeGroup.position).add(camOffset);
            camera.lookAt(globeGroup.position);
            camera.updateMatrixWorld();

            starField.rotation.y += 0.00012;

            renderer.render(scene, camera);

            // Project 3D positions to 2D screen space with precomputed vectors & stateful display caching
            const width = container.clientWidth;
            const height = container.clientHeight;
            camToCenter.copy(camera.position).sub(globeGroup.position).normalize();

            const list = city3DListRef.current;
            const len = list.length;

            for (let i = 0; i < len; i++) {
                const item = list[i];
                const name = item.name;
                const el = markerRefs.current[name];
                if (!el) continue;

                const facingDot = item.surfaceNormal.dot(camToCenter);
                const isFacing = facingDot >= 0.15;
                const wasFacing = visibilityState[name];

                if (!isFacing) {
                    if (wasFacing !== false) {
                        el.style.display = 'none';
                        visibilityState[name] = false;
                    }
                    continue;
                }

                if (wasFacing !== true) {
                    el.style.display = 'block';
                    visibilityState[name] = true;
                }

                tempVec.copy(item.localPos).add(globeGroup.position);
                tempVec.project(camera);

                const screenX = (tempVec.x * 0.5 + 0.5) * width;
                const screenY = (-(tempVec.y * 0.5) + 0.5) * height;

                el.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;
            }
        };

        animate();

        return () => {
            isDisposed = true;
            cancelAnimationFrame(rafId);
            interactionEl.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerCancel);
            interactionEl.removeEventListener('wheel', onWheel);
            window.removeEventListener('wheel', onWindowWheel);
            window.removeEventListener('resize', handleResize);
            if (renderer.domElement && renderer.domElement.parentNode === container) {
                container.removeChild(renderer.domElement);
            }
            renderer.dispose();
        };
    }, []);

    const baselineSavings = baselineCity?.savings[roleKey] ?? 0;

    const handleHover = useCallback((city: CityData) => {
        if (!isOnboarded) return;
        setInternalHoveredCity(city);
        onHoverCity?.(city);
    }, [isOnboarded, onHoverCity]);

    const handleLeave = useCallback(() => {
        if (!isOnboarded) return;
        setInternalHoveredCity(null);
        onHoverCity?.(null);
    }, [isOnboarded, onHoverCity]);

    const handleClick = useCallback((city: CityData) => {
        if (!isOnboarded) return;
        const s = cameraStateRef.current;
        const pressDuration = performance.now() - s.downTime;
        if (s.dragMoved || s.maxDragDist > 5 || pressDuration > 350) {
            return;
        }

        s.targetLat = city.lat;
        const currentLngNorm = ((s.lng % 360) + 360) % 360;
        const targetLngNorm = ((city.lng % 360) + 360) % 360;
        let diff = targetLngNorm - currentLngNorm;
        if (diff > 180) diff -= 360;
        if (diff < -180) diff += 360;
        s.targetLng = s.lng + diff;
        s.velLng = 0;
        s.velLat = 0;
        s.targetCenterXOffset = 4; // Center in open viewport stage between left & right panels
        prevTargetCenterRef.current = { lat: city.lat, lng: city.lng };

        onSelectCity(city);
    }, [isOnboarded, onSelectCity]);

    return (
        <div
            ref={rootRef}
            className="relative z-0 isolate h-full w-full overflow-hidden select-none bg-[#030712] touch-none cursor-grab active:cursor-grabbing"
        >
            {/* Deep Cosmos Radial Backdrop */}
            <div
                className="pointer-events-none absolute inset-0"
                style={{
                    background:
                        'radial-gradient(circle at 50% 60%, rgba(29, 78, 216, 0.16) 0%, rgba(15, 23, 42, 0.35) 45%, rgba(3, 7, 18, 0.95) 100%)',
                }}
            />

            {/* Three.js Canvas Mount */}
            <div ref={mountRef} className="h-full w-full" />

            {/* Projected Glowing City Nodes */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {cities.map((city) => {
                    const isVisible = visibleSet.has(city.name);
                    const isClickable = clickableSet.has(city.name);
                    const savingsVal = city.savings[roleKey] || 0;
                    const savingsBand = city.savingsRange?.[roleKey];
                    const baselineBand = baselineCity?.savingsRange?.[roleKey];
                    const isBaseline = city.name === baselineCity?.name;
                    const isHovered = activeHoveredCity?.name === city.name;
                    const isSelected = selectedCity?.name === city.name;
                    const isAnchor = !!city.isArbitrageBase;
                    const rankRatio = rankRatioMap[city.name] ?? 0.5;

                    return (
                        <CityMarker
                            key={city.name}
                            city={city}
                            isVisible={isVisible}
                            isClickable={isClickable}
                            isOnboarded={isOnboarded}
                            isHovered={isHovered}
                            isSelected={isSelected}
                            isBaseline={isBaseline}
                            isAnchor={isAnchor}
                            savingsVal={savingsVal}
                            savingsBand={savingsBand}
                            baselineSavings={baselineSavings}
                            baselineBand={baselineBand}
                            baselineCityName={baselineCity?.name ?? ''}
                            rankRatio={rankRatio}
                            minSavings={minSavings}
                            maxSavings={maxSavings}
                            visibleCount={visibleCities.length}
                            isNomadMode={isNomadMode}
                            arbitrationCityId={arbitrationCityId}
                            onHover={handleHover}
                            onLeave={handleLeave}
                            onClick={handleClick}
                            markerRef={(el) => {
                                markerRefs.current[city.name] = el;
                            }}
                        />
                    );
                })}
            </div>
        </div>
    );
});
