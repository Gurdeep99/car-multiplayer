import { useRef, useEffect, useState, useCallback } from "react";

// Desktop events listeners

const keyCodeToDirection = {
  // Arrow keys
  38: "up",
  40: "down",
  37: "left",
  39: "right",
  // WASD keys
  87: "up",    // W
  83: "down",  // S
  65: "left",  // A
  68: "right", // D
};

export const useKeys = () => {
  const [keysDown, setKeysDown] = useState({
    up: false,
    down: false,
    left: false,
    right: false,
  });

  const handleKeyDown = useCallback((e) => {
    const { keyCode } = e;
    const direction = keyCodeToDirection[keyCode];
    if (!direction) return;

    // onKeyDown event
    setKeysDown((previousPressedKeys) => {
      return { ...previousPressedKeys, [direction]: true };
    });
  });

  const handleKeyUp = useCallback((e) => {
    const { keyCode } = e;
    const direction = keyCodeToDirection[keyCode];
    if (!direction) return;

    // onKeyUp event
    setKeysDown((previousPressedKeys) => {
      return { ...previousPressedKeys, [direction]: false };
    });
  });

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return function cleanup() {
      window.removeEventListener("keydown", handleKeyDown);
      window.addEventListener("keyup", handleKeyUp);
    };
  }, []);

  return keysDown;
};
