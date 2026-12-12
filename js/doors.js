import * as THREE from 'three';

export function createDoorSystem(scene, options = {}) {
  const {
    getPlayerPos = () => new THREE.Vector3(0, 0, 0),
    onPromptChange = null,
  } = options;

  const doorGroup = new THREE.Group();
  doorGroup.name = 'DoorSystemGroup';
  scene.add(doorGroup);

  const doors = [];
  let nearestDoor = null;

  // Shared materials
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x3b3348,
    roughness: 0.65,
    metalness: 0.25,
  });

  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x241d2e,
    roughness: 0.5,
    metalness: 0.35,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x6c4ce6,
    emissive: 0x2a146b,
    emissiveIntensity: 0.6,
    roughness: 0.35,
    metalness: 0.6,
  });

  const handleMat = new THREE.MeshStandardMaterial({
    color: 0xf4c542,
    emissive: 0x5c4200,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.85,
  });

  const gateIronMat = new THREE.MeshStandardMaterial({
    color: 0x1e242d,
    roughness: 0.45,
    metalness: 0.82,
  });

  const gateAccentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.5,
    roughness: 0.3,
    metalness: 0.7,
  });

  /**
   * Spawns a hinged door or garden gate at (x, y, z) rotated by `rotY` (or `yaw`).
   * Supports type: 'door' (default) or 'gate'.
   */
  function addDoor({
    x = 0,
    y = 0,
    z = 0,
    rotY = undefined,
    yaw = undefined,
    width = 3.2,
    height = 4.6,
    thickness = 0.28,
    isOpen = false,
    openAngle = Math.PI * 0.52,
    interactRadius = 4.5,
    type = 'door',
    label = undefined,
  } = {}) {
    const angleY = Number.isFinite(rotY) ? rotY : (Number.isFinite(yaw) ? yaw : 0);
    const isGate = type === 'gate';

    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = angleY;

    const frameDepth = thickness + 0.28;
    const postThickness = isGate ? 0.34 : 0.26;
    const activeFrameMat = isGate ? gateIronMat : frameMat;
    const activeTrimMat = isGate ? gateAccentMat : trimMat;

    // Left & right posts
    const leftPost = new THREE.Mesh(
      new THREE.BoxGeometry(postThickness, height, frameDepth),
      activeFrameMat
    );
    leftPost.position.set(-width / 2 - postThickness / 2, height / 2, 0);
    leftPost.castShadow = true;
    leftPost.receiveShadow = true;

    const rightPost = new THREE.Mesh(
      new THREE.BoxGeometry(postThickness, height, frameDepth),
      activeFrameMat
    );
    rightPost.position.set(width / 2 + postThickness / 2, height / 2, 0);
    rightPost.castShadow = true;
    rightPost.receiveShadow = true;

    root.add(leftPost, rightPost);

    if (!isGate) {
      // Top lintel & glowing rune strip for doors
      const topBar = new THREE.Mesh(
        new THREE.BoxGeometry(width + postThickness * 2, postThickness, frameDepth),
        activeFrameMat
      );
      topBar.position.set(0, height + postThickness / 2, 0);
      topBar.castShadow = true;

      const runeBar = new THREE.Mesh(
        new THREE.BoxGeometry(width * 0.72, 0.08, frameDepth + 0.04),
        activeTrimMat
      );
      runeBar.position.set(0, height + postThickness * 0.5, 0);

      root.add(topBar, runeBar);
    } else {
      // Finial caps on gate pillars
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(
          new THREE.ConeGeometry(postThickness * 0.75, 0.7, 4),
          activeTrimMat
        );
        cap.position.set(side * (width / 2 + postThickness / 2), height + 0.35, 0);
        cap.rotation.y = Math.PI / 4;
        root.add(cap);
      }
    }

    // Hinge pivot on the left side of the opening
    const hinge = new THREE.Group();
    hinge.position.set(-width / 2, 0, 0);

    const leafWidth = Math.max(0.4, width - 0.06);
    const leafHeight = Math.max(0.4, height - 0.04);

    if (!isGate) {
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(leafWidth, leafHeight, thickness),
        panelMat
      );
      leaf.position.set(leafWidth / 2, leafHeight / 2, 0);
      leaf.castShadow = true;
      leaf.receiveShadow = true;

      const borderTop = new THREE.Mesh(
        new THREE.BoxGeometry(leafWidth - 0.3, 0.12, thickness + 0.05),
        activeTrimMat
      );
      borderTop.position.set(leafWidth / 2, leafHeight - 0.35, 0);

      const borderBot = new THREE.Mesh(
        new THREE.BoxGeometry(leafWidth - 0.3, 0.12, thickness + 0.05),
        activeTrimMat
      );
      borderBot.position.set(leafWidth / 2, 0.35, 0);

      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.55, thickness + 0.24),
        handleMat
      );
      handle.position.set(leafWidth - 0.35, leafHeight * 0.45, 0);
      handle.castShadow = true;

      hinge.add(leaf, borderTop, borderBot, handle);
    } else {
      // Wrought-style garden gate rails + vertical bars
      const railThickness = Math.max(0.14, thickness * 0.75);
      for (const railY of [0.25, leafHeight * 0.5, leafHeight - 0.22]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(leafWidth, 0.16, railThickness),
          gateIronMat
        );
        rail.position.set(leafWidth / 2, railY, 0);
        rail.castShadow = true;
        rail.receiveShadow = true;
        hinge.add(rail);
      }

      const barCount = Math.max(4, Math.floor(leafWidth / 0.45));
      for (let i = 0; i <= barCount; i++) {
        const bx = (i / barCount) * leafWidth;
        const bar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, leafHeight, 6),
          i % 3 === 0 ? activeTrimMat : gateIronMat
        );
        bar.position.set(bx, leafHeight / 2, 0);
        bar.castShadow = true;
        hinge.add(bar);
      }

      const latch = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.45, railThickness + 0.18),
        handleMat
      );
      latch.position.set(leafWidth - 0.18, leafHeight * 0.5, 0);
      hinge.add(latch);
    }

    root.add(hinge);
    doorGroup.add(root);

    const effectiveOpenAngle = isGate && openAngle === Math.PI * 0.52
      ? Math.PI * 0.55
      : openAngle;

    const doorData = {
      root,
      hinge,
      type: isGate ? 'gate' : 'door',
      label: label || (isGate ? 'Gate' : 'Door'),
      width,
      height,
      thickness,
      isOpen: Boolean(isOpen),
      targetAngle: isOpen ? effectiveOpenAngle : 0,
      openAngle: effectiveOpenAngle,
      interactRadius,
      worldPos: new THREE.Vector3(x, y + height * 0.4, z),
    };

    hinge.rotation.y = doorData.targetAngle;
    doors.push(doorData);
    return doorData;
  }

  // Default interactive test door & garden gate near spawn so you can test immediately
  addDoor({ x: 0, y: 0, z: -12, rotY: 0, isOpen: false, type: 'door', label: 'Door' });
  addDoor({ x: 9, y: 0, z: -12, rotY: 0, isOpen: false, type: 'gate', label: 'Garden Gate' });

  function toggleDoor(door) {
    if (!door) return false;
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? door.openAngle : 0;
    return door.isOpen;
  }

  /**
   * Call this when the player presses `G`.
   * Toggles the closest door or gate within `interactRadius`.
   */
  function interact() {
    if (!nearestDoor) return false;
    toggleDoor(nearestDoor);
    return true;
  }

  function getNearestDoor(playerPos) {
    if (!playerPos) return null;

    let closest = null;
    let bestDistSq = Infinity;

    for (const door of doors) {
      const dx = playerPos.x - door.worldPos.x;
      const dz = playerPos.z - door.worldPos.z;
      const distSq = dx * dx + dz * dz;
      const maxSq = door.interactRadius * door.interactRadius;

      if (distSq <= maxSq && distSq < bestDistSq) {
        bestDistSq = distSq;
        closest = door;
      }
    }

    return closest;
  }

  /**
   * Computes live AABB colliders for closed (or partially closed) doors and gates.
   * Once swung open past ~0.65 rad, passage is unblocked.
   */
  function getColliders() {
    const colliders = [];

    for (const door of doors) {
      if (door.isOpen && Math.abs(door.hinge.rotation.y) > 0.65) {
        continue;
      }

      door.root.updateMatrixWorld(true);
      door.hinge.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(door.hinge);
      if (box.isEmpty()) continue;

      colliders.push({
        minX: box.min.x,
        maxX: box.max.x,
        minY: box.min.y,
        maxY: box.max.y,
        minZ: box.min.z,
        maxZ: box.max.z,
        isDoor: true,
        isGate: door.type === 'gate',
      });
    }

    return colliders;
  }

  function update(dt = 0.016) {
    const safeDt = Math.min(Math.max(dt, 0), 0.1);
    const speed = Math.min(1, safeDt * 8);

    for (const door of doors) {
      door.hinge.rotation.y += (door.targetAngle - door.hinge.rotation.y) * speed;
    }

    const playerPos = getPlayerPos();
    nearestDoor = playerPos ? getNearestDoor(playerPos) : null;

    if (typeof onPromptChange === 'function') {
      if (nearestDoor) {
        onPromptChange(
          nearestDoor.isOpen
            ? `Press [G] to Close ${nearestDoor.label}`
            : `Press [G] to Open ${nearestDoor.label}`
        );
      } else {
        onPromptChange('');
      }
    }
  }

  function clear() {
    while (doorGroup.children.length > 0) {
      doorGroup.remove(doorGroup.children[0]);
    }
    doors.length = 0;
    nearestDoor = null;
  }

  return {
    group: doorGroup,
    doors,
    addDoor,
    toggleDoor,
    interact,
    getNearestDoor,
    getColliders,
    update,
    clear,
  };
}