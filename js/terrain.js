
import * as THREE from "three";

export function createTerrain(scene, regions = []) {
    const terrainGroup = new THREE.Group();
    terrainGroup.name = "OpenWorldTerrain";

    const TERRAIN_SIZE = 1000;
    const SEGMENTS = 240;
    const HALF_SIZE = TERRAIN_SIZE / 2;

    const smoothstep = (min, max, value) => {
        const t = THREE.MathUtils.clamp(
            (value - min) / (max - min),
            0,
            1
        );

        return t * t * (3 - 2 * t);
    };

    function noise(x, z) {
        return (
            Math.sin(x * 0.018 + Math.cos(z * 0.013)) *
            Math.cos(z * 0.021 + Math.sin(x * 0.012))
        );
    }

    function getDistance(x, z, centerX, centerZ) {
        return Math.sqrt(
            (x - centerX) ** 2 +
            (z - centerZ) ** 2
        );
    }

    function getRegionInfluence(x, z, centerX, centerZ, radius) {
        const distance = getDistance(x, z, centerX, centerZ);

        return 1 - smoothstep(radius * 0.35, radius * 1.25, distance);
    }

    function getHeightAt(x, z) {
        // Base rolling landscape
        const broadHills =
            Math.sin(x * 0.009) * 3 +
            Math.cos(z * 0.011) * 3.5;

        const mediumHills =
            noise(x, z) * 5 +
            noise(x * 1.8, z * 1.8) * 2;

        let height = broadHills + mediumHills;

        // Forest region: gentle rolling hills
        const forest = getRegionInfluence(
            x, z, -230, 0, 135
        );

        const forestHeight =
            Math.sin(x * 0.025) * 4 +
            Math.cos(z * 0.022) * 4 +
            noise(x * 1.5, z * 1.5) * 3;

        height = THREE.MathUtils.lerp(
            height,
            forestHeight + 5,
            forest
        );

        // Mountain region: tall peaks and valleys
        const mountain = getRegionInfluence(
            x, z, 0, -230, 135
        );

        const mountainDistance = getDistance(
            x, z, 0, -230
        );

        const mountainShape = Math.max(
            0,
            1 - mountainDistance / 190
        );

        const mountainPeaks =
            Math.abs(Math.sin(x * 0.025) *
            Math.cos(z * 0.022)) * 28;

        const mountainHeight =
            mountainShape * (35 + mountainPeaks) +
            noise(x * 0.8, z * 0.8) * 5;

        height = THREE.MathUtils.lerp(
            height,
            mountainHeight,
            mountain
        );

        // Desert: mostly flat with rolling dunes
        const desert = getRegionInfluence(
            x, z, 230, 0, 135
        );

        const dunes =
            Math.sin(x * 0.025 + z * 0.012) * 5 +
            Math.cos(z * 0.018) * 3;

        height = THREE.MathUtils.lerp(
            height,
            dunes + 1,
            desert
        );

        // Frozen region: smooth icy hills
        const frozen = getRegionInfluence(
            x, z, 0, 230, 135
        );

        const frozenHeight =
            Math.sin(x * 0.016) * 7 +
            Math.cos(z * 0.019) * 6 +
            noise(x * 1.2, z * 1.2) * 4;

        height = THREE.MathUtils.lerp(
            height,
            frozenHeight + 4,
            frozen
        );

        // Forbidden region: rougher and higher ground
        const forbidden = getRegionInfluence(
            x, z, 230, 230, 135
        );

        const forbiddenHeight =
            Math.abs(noise(x * 1.4, z * 1.4)) * 15 +
            Math.sin(x * 0.018) * 7 +
            Math.cos(z * 0.02) * 7 +
            8;

        height = THREE.MathUtils.lerp(
            height,
            forbiddenHeight,
            forbidden
        );

        // Keep Hunter City relatively flat
        const cityDistance = getDistance(x, z, 0, 0);
        const cityInfluence = 1 - smoothstep(65, 115, cityDistance);

        height = THREE.MathUtils.lerp(
            height,
            0,
            cityInfluence
        );

        // Keep terrain within reasonable walking elevations
        return THREE.MathUtils.clamp(height, -8, 75);
    }

    const geometry = new THREE.PlaneGeometry(
        TERRAIN_SIZE,
        TERRAIN_SIZE,
        SEGMENTS,
        SEGMENTS
    );

    geometry.rotateX(-Math.PI / 2);

    const positions = geometry.attributes.position;
    const colors = [];

    const colorGrass = new THREE.Color(0x477d3c);
    const colorForest = new THREE.Color(0x285d32);
    const colorMountain = new THREE.Color(0x77766f);
    const colorDesert = new THREE.Color(0xc7a15b);
    const colorFrozen = new THREE.Color(0xb9d9e8);
    const colorForbidden = new THREE.Color(0x514b63);
    const colorCity = new THREE.Color(0x71816b);

    for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i);
        const z = positions.getZ(i);

        const height = getHeightAt(x, z);

        positions.setY(i, height);

        const forest = getRegionInfluence(
            x, z, -230, 0, 135
        );

        const mountain = getRegionInfluence(
            x, z, 0, -230, 135
        );

        const desert = getRegionInfluence(
            x, z, 230, 0, 135
        );

        const frozen = getRegionInfluence(
            x, z, 0, 230, 135
        );

        const forbidden = getRegionInfluence(
            x, z, 230, 230, 135
        );

        const city = 1 - smoothstep(
            65,
            115,
            getDistance(x, z, 0, 0)
        );

        let color = colorGrass.clone();

        color.lerp(colorForest, forest);
        color.lerp(colorMountain, mountain);
        color.lerp(colorDesert, desert);
        color.lerp(colorFrozen, frozen);
        color.lerp(colorForbidden, forbidden);
        color.lerp(colorCity, city);

        // Slight colour variation based on elevation
        const elevationShade = THREE.MathUtils.clamp(
            height / 100,
            0,
            0.2
        );

        color.multiplyScalar(1 - elevationShade);

        colors.push(color.r, color.g, color.b);
    }

    positions.needsUpdate = true;

    geometry.setAttribute(
        "color",
        new THREE.Float32BufferAttribute(colors, 3)
    );

    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.95,
        metalness: 0,
        side: THREE.DoubleSide
    });

    const terrain = new THREE.Mesh(geometry, material);

    terrain.name = "MainWorldTerrain";
    terrain.receiveShadow = true;
    terrain.castShadow = false;

    terrainGroup.add(terrain);
    scene.add(terrainGroup);

    function update(deltaTime) {
        // Reserved for future dynamic terrain effects.
    }

    function dispose() {
        geometry.dispose();
        material.dispose();
        scene.remove(terrainGroup);
    }

    return {
        group: terrainGroup,
        terrain,
        getHeightAt,
        update,
        dispose
    };
}
