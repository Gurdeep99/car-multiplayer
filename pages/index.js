import Head from "next/head";
import { useEffect, useState, useRef } from "react";

import Snackbar from "@material-ui/core/Snackbar";

import Canvas from "@/components/Canvas";
import Car from "@/components/Car";
import MobileControls from "@/components/MobileControls";
import Layout from "@/components/Layout";

import { MobileDrivingContextProvider } from "@/context/mobileControls";
import { CarSpecsContextProvider } from "@/context/carSpecs";

import { useCar } from "@/hooks/useCar";
import { useWindowDimensions } from "@/hooks/useWindowDimensions";
import { useVolume } from "@/hooks/useVolume";
import { SettingsContextProvider } from "@/context/settingsControl";
import { getSettings } from "@/context/settingsControl";
import { getCarSpecs } from "@/context/carSpecs";

import { io } from "socket.io-client";

function Game() {
  const { car, canvasRef, renderDriftForPlayer } = useCar();
  const carSpecs = getCarSpecs();
  const { windowHeight, windowWidth } = useWindowDimensions();

  const [snackScore, toggleSnackScore] = useState(false);
  const [snackVolume, toggleSnackVolume] = useState({
    value: false,
    firstTime: true,
  });

  const { microphone, microphoneAuthorized } = getSettings();
  const volume = useVolume();

  // Multiplayer State
  // Use refs for high-frequency updates to avoid re-running effects constantly
  const otherPlayersRef = useRef({});
  const [otherPlayersState, setOtherPlayersState] = useState({}); // For rendering
  const socketRef = useRef();
  const myIdRef = useRef(null);
  const carRef = useRef(car); // Keep track of latest car state for collision loop

  // Update car ref whenever car state changes
  useEffect(() => {
    carRef.current = car;
  }, [car]);

  useEffect(() => {
    // Connect to backend
    socketRef.current = io("https://socket.gurdeep.net");

    socketRef.current.on("connect", () => {
      myIdRef.current = socketRef.current.id;
      console.log("Connected with ID:", socketRef.current.id);

      // Emit initial details (car type)
      socketRef.current.emit("updateDetails", {
        className: carSpecs.className
      });
    });

    socketRef.current.on("currentPlayers", (players) => {
      const others = { ...players };
      if (socketRef.current?.id) delete others[socketRef.current.id];
      otherPlayersRef.current = others;
      setOtherPlayersState(others);
    });

    socketRef.current.on("newPlayer", (player) => {
      otherPlayersRef.current = { ...otherPlayersRef.current, [player.id]: player };
      setOtherPlayersState({ ...otherPlayersRef.current });
    });

    socketRef.current.on("playerMoved", (player) => {
      otherPlayersRef.current = { ...otherPlayersRef.current, [player.id]: player };
      setOtherPlayersState({ ...otherPlayersRef.current });
    });

    socketRef.current.on("playerDetailsUpdated", (player) => {
      otherPlayersRef.current = { ...otherPlayersRef.current, [player.id]: player };
      setOtherPlayersState({ ...otherPlayersRef.current });
    });

    socketRef.current.on("playerDisconnected", (id) => {
      const newPlayers = { ...otherPlayersRef.current };
      delete newPlayers[id];
      otherPlayersRef.current = newPlayers;
      setOtherPlayersState(newPlayers);
    });

    socketRef.current.on("scoreUpdate", ({ id, score }) => {
      const p = otherPlayersRef.current[id];
      if (p) {
        otherPlayersRef.current = {
          ...otherPlayersRef.current,
          [id]: { ...p, score }
        };
        setOtherPlayersState({ ...otherPlayersRef.current });
      }
    });

    return () => {
      socketRef.current.disconnect();
    };
  }, []); // Run once

  // Sync car type if it changes
  useEffect(() => {
    if (socketRef.current && myIdRef.current) {
      socketRef.current.emit("updateDetails", {
        className: carSpecs.className
      });
    }
  }, [carSpecs.className]);

  // Emit movement updates - throttle if needed
  useEffect(() => {
    if (socketRef.current && myIdRef.current) {
      const { x, y, angle, isDrifting } = car;
      socketRef.current.emit("playerMovement", { x, y, angle, isDrifting });
    }
  }, [car]);

  // Collision Detection & Remote Drift Loop - runs independently of react render cycle
  useEffect(() => {
    const interval = setInterval(() => {
      if (!socketRef.current || !myIdRef.current) return;

      const currentCar = carRef.current;
      const { x, y, angle } = currentCar;

      // Calculate front of car
      const frontX = x + Math.sin(angle) * 20;
      const frontY = y - Math.cos(angle) * 20;

      Object.values(otherPlayersRef.current).forEach((p) => {
        // Simple distance check
        const dist = Math.hypot(frontX - p.x, frontY - p.y);

        if (dist < 30) {
          // Collision detected!
          socketRef.current.emit("collision", { targetId: p.id });
        }

        // Render drift for remote player
        if (p.isDrifting) {
          renderDriftForPlayer(p);
        }
      });
    }, 50); // Check every 50ms

    return () => clearInterval(interval);
  }, []); // Run once on mount

  useEffect(() => {
    if (car.highestDrift > 10) toggleSnackScore(true);
  }, [car.highestDrift]);

  useEffect(() => {
    if (snackVolume.firstTime && microphone && microphoneAuthorized) {
      if (volume.reachThreshold)
        toggleSnackVolume({ value: true, firstTime: true });
    }
  }, [volume]);

  return (
    <>
      <Head>
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0"
        ></meta>
      </Head>

      <main>
        {/* Joined Users & Scoreboard */}
        <div className="fixed top-4 left-4 z-50 bg-black bg-opacity-50 p-4 rounded text-white pointer-events-none">
          <h3 className="font-bold border-b mb-2">Players</h3>
          <ul>
            <li className="text-green-400">You (Score: 0)</li>
            {Object.values(otherPlayersState).map(p => (
              <li key={p.id} style={{ color: p.color || 'white' }}>
                {p.name || p.id.substr(0, 5)}: {p.score || 0}
              </li>
            ))}
          </ul>
        </div>

        <Snackbar
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
          open={snackScore}
          onClose={() => toggleSnackScore(false)}
          onClick={() => toggleSnackScore(false)}
          autoHideDuration={6000}
          message={
            <p>
              <span className="font-bold">Best drift :</span>{" "}
              {Math.round(car.highestDrift)} meters
            </p>
          }
        />
        <Snackbar
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
          color="primary"
          open={snackVolume.firstTime && snackVolume.value}
          onClose={() => toggleSnackVolume({ value: false, firstTime: false })}
          onClick={() => toggleSnackVolume({ value: false, firstTime: false })}
          autoHideDuration={6000}
          message={
            <>
              <p className="text-center">
                You've unlocked acceleration by shout. Keep it loud to go forward!
              </p>
            </>
          }
        />
        <Canvas
          canvasRef={canvasRef}
          className="canvas"
          width={windowWidth || 500}
          height={windowHeight || 500}
        />
        <Scene
          car={car}
          otherPlayers={otherPlayersState}
          dimensions={{ height: windowHeight, width: windowWidth }}
        />
        <MobileControls />
      </main>
    </>
  );
}

const Scene = ({ car, otherPlayers, dimensions }) => {
  return (
    <>
      <div className="scene">
        {/* Local Player */}
        <Car style={{ transform: car.styles }} />

        {/* Remote Players */}
        {otherPlayers && Object.values(otherPlayers).map(p => (
          <Car
            key={p.id}
            // Determine class based on player data if available, else default
            // We're not sending 'type' yet, so let's default to 'sedan' or random if we want
            className="sedan"
            style={{
              transform: `translate(${p.x}px, ${p.y}px) rotate(${(p.angle * 180) / Math.PI}deg)`,
              // Use CSS filter to tint car based on assigned color
              filter: `drop-shadow(0 0 2px ${p.color})`
            }}
          />
        ))}
      </div>
    </>
  );
};

const GamePage = () => (
  <SettingsContextProvider>
    <CarSpecsContextProvider>
      <MobileDrivingContextProvider>
        <Layout>
          <Game />
        </Layout>
      </MobileDrivingContextProvider>
    </CarSpecsContextProvider>
  </SettingsContextProvider>
);

export default GamePage;
