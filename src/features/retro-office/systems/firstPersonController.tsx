"use client";

import { PerspectiveCamera, PointerLockControls } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";

// First-person "walk the office" mode. Swaps in a perspective camera, locks
// the pointer for mouse-look, and moves on the floor plane with WASD/arrows.
// Walker drives this directly — it is NOT an agent; it is the human in the room.
const EYE_HEIGHT = 1.5; // world units off the floor — roughly standing height
const MOVE_SPEED = 4.5; // world units per second
const SPRINT_MULTIPLIER = 2; // hold Shift to move faster

export function FirstPersonController({
  spawn,
  onExit,
}: {
  spawn: [number, number, number];
  onExit?: () => void;
}): React.JSX.Element {
  // drei forwards the underlying three PointerLockControls instance here. Typed
  // as any because the runtime shape (camera/object/moveForward) varies slightly
  // across three versions and we guard each access at runtime.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null);
  const keys = useRef<Record<string, boolean>>({});

  // Track held movement keys. Escape exits first-person entirely.
  useEffect(() => {
    const down = (event: KeyboardEvent): void => {
      const key = event.key.toLowerCase();
      keys.current[key] = true;
      if (key === "escape") onExit?.();
    };
    const up = (event: KeyboardEvent): void => {
      keys.current[event.key.toLowerCase()] = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [onExit]);

  // Request pointer lock shortly after entering so the user is "in" immediately.
  // The browser may reject if there was no recent user gesture; clicking the
  // scene then locks via PointerLockControls' own click handler as a fallback.
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        controlsRef.current?.lock?.();
      } catch {
        // Ignored — fall back to click-to-lock.
      }
    }, 60);
    return () => window.clearTimeout(id);
  }, []);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const k = keys.current;
    const sprint = k["shift"] ? SPRINT_MULTIPLIER : 1;
    const step = MOVE_SPEED * sprint * Math.min(delta, 0.05);

    let forward = 0;
    let strafe = 0;
    if (k["w"] || k["arrowup"]) forward += 1;
    if (k["s"] || k["arrowdown"]) forward -= 1;
    if (k["d"] || k["arrowright"]) strafe += 1;
    if (k["a"] || k["arrowleft"]) strafe -= 1;

    // moveForward / moveRight keep the camera on the floor plane (they zero the
    // vertical component), so walking never drifts up or down.
    if (forward !== 0 && typeof controls.moveForward === "function") {
      controls.moveForward(step * forward);
    }
    if (strafe !== 0 && typeof controls.moveRight === "function") {
      controls.moveRight(step * strafe);
    }

    // Belt-and-suspenders: pin eye height in case a version of the controls
    // lets vertical drift through.
    const cam = controls.camera ?? controls.object;
    if (cam?.position) cam.position.y = EYE_HEIGHT;
  });

  return (
    <>
      <PerspectiveCamera
        makeDefault
        fov={72}
        near={0.05}
        far={300}
        position={[spawn[0], EYE_HEIGHT, spawn[2]]}
      />
      <PointerLockControls ref={controlsRef} />
    </>
  );
}

export default FirstPersonController;
