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

  /**
   * Spawns a hinged door at (x, y, z) rotated by `rotY` radians.
   * Door width = 3.2, height = 4.6, thickness = 0.28.
   */
  function addDoor({
    x = 0,
    y = 0,
    z = 0,
    rotY = 0,
    width = 3.2,
    height = 4.6,
    thickness = 0.28,
    isOpen = false,
    openAngle = Math.PI * 0.52,
    interactRadius = 4.2,
  } = {}) {
    const root = new THREE.Group();
    root.position.set(x, y, z);
    root.rotation.y = rotY;

    const frameDepth = thickness + 0.24;
    const postThickness = 0.26;

    // Left & right door posts
    const leftPost = new THREE.Mesh(
      new THREE.BoxGeometry(postThickness, height, frameDepth),
      frameMat
    );
    leftPost.position.set(-width / 2 - postThickness / 2, height / 2, 0);
    leftPost.castShadow = true;
    leftPost.receiveShadow = true;

    const rightPost = new THREE.Mesh(
      new THREE.BoxGeometry(postThickness, height, frameDepth),
      frameMat
    );
    rightPost.position.set(width / 2 + postThickness / 2, height / 2, 0);
    rightPost.castShadow = true;
    rightPost.receiveShadow = true;

    // Top lintel
    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(width + postThickness * 2, postThickness, frameDepth),
      frameMat
    );
    topBar.position.set(0, height + postThickness / 2, 0);
    topBar.castShadow = true;

    // Glowing rune strip on lintel
    const runeBar = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.72, 0.08, frameDepth + 0.04),
      trimMat
    );
    runeBar.position.set(0, height + postThickness * 0.5, 0);

    root.add(leftPost, rightPost, topBar, runeBar);

    // Hinge pivot on the left side of the doorway
    const hinge = new THREE.Group();
    hinge.position.set(-width / 2, 0, 0);

    const doorWidth = width - 0.06;
    const doorHeight = height - 0.04;

    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, doorHeight, thickness),
      panelMat
    );
    // Offset leaf so its left edge sits right on the hinge pivot
    leaf.position.set(doorWidth / 2, doorHeight / 2, 0);
    leaf.castShadow = true;
    leaf.receiveShadow = true;

    // Decorative border strips
    const borderTop = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth - 0.3, 0.12, thickness + 0.05),
      trimMat
    );
    borderTop.position.set(doorWidth / 2, doorHeight - 0.35, 0);

    const borderBot = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth - 0.3, 0.12, thickness + 0.05),
      trimMat
    );
    borderBot.position.set(doorWidth / 2, 0.35, 0);

    // Handle on the right/latch side
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.55, thickness + 0.24),
      handleMat
    );
    handle.position.set(doorWidth - 0.35, doorHeight * 0.45, 0);
    handle.castShadow = true;

    hinge.add(leaf, borderTop, borderBot, handle);
    root.add(hinge);
    doorGroup.add(root);

    const doorData = {
      root,
      hinge,
      width,
      height,
      thickness,
      isOpen,
      targetAngle: isOpen ? openAngle : 0,
      openAngle,
      interactRadius,
      worldPos: new THREE.Vector3(x, y + height * 0.4, z),
    };

    hinge.rotation.y = doorData.targetAngle;
    doors.push(doorData);
    return doorData;
  }

  // Default test doors in the world so you can immediately walk up and press G
  addDoor({ x: 0, y: 0, z: -12, rotY: 0, isOpen: false });
  addDoor({ x: 10, y: 0, z: -12, rotY: 0, isOpen: false });

  function toggleDoor(door) {
    if (!door) return;
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? door.openAngle : 0;
    return door.isOpen;
  }

  /**
   * Call this when the player presses `G`.
   * Toggles the closest door within `interactRadius`.
   */
  function interact() {
    if (!nearestDoor) return false;
    toggleDoor(nearestDoor);
    return true;
  }

  function getNearestDoor(playerPos) {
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
   * Returns AABB colliders for currently closed doors so player/world collision
   * can block walking through shut doors, while allowing passage when open.
   */
  function getColliders() {
    const colliders = [];

    for (const door of doors) {
      if (door.isOpen && Math.abs(door.hinge.rotation.y) > 0.65) {
        continue;
      }

      door.root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(door.hinge);
      colliders.push({
        minX: box.min.x,
        maxX: box.max.x,
        minY: box.min.y,
        maxY: box.max.y,
        minZ: box.min.z,
        maxZ: box.max.z,
        isDoor: true,
      });
    }

    return colliders;
  }

  function update(dt = 0.016) {
    const speed = Math.min(1, dt * 8);

    for (const door of doors) {
      door.hinge.rotation.y += (door.targetAngle - door.hinge.rotation.y) * speed;
    }

    const playerPos = getPlayerPos();
    nearestDoor = playerPos ? getNearestDoor(playerPos) : null;

    if (typeof onPromptChange === 'function') {
      if (nearestDoor) {
        onPromptChange(
          nearestDoor.isOpen ? 'Press [G] to Close Door' : 'Press [G] to Open Door'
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