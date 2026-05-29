import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";

const SOCKET_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api")
  .replace("/api", "");

// Module-level singleton — survives component remounts
let _socket: Socket | null = null;
let _currentToken: string | null = null;
const _listeners = new Set<(connected: boolean) => void>();

function notifyListeners(connected: boolean) {
  _listeners.forEach(fn => fn(connected));
}

function initSocket(token: string) {
  if (_socket && _currentToken === token && _socket.connected) return;
  if (_socket) { _socket.disconnect(); _socket = null; }

  _currentToken = token;
  _socket = io(SOCKET_URL, {
    auth: { token },
    transports: ["polling", "websocket"],   // polling first — more reliable
    reconnection: true,
    reconnectionDelay: 3000,
    reconnectionAttempts: 10,
    timeout: 10000,
  });

  _socket.on("connect",    () => notifyListeners(true));
  _socket.on("disconnect", () => notifyListeners(false));
  _socket.on("connect_error", (err) => {
    // Only warn, don't log every retry
    if (!err.message.includes("xhr poll error")) {
      console.warn("Socket:", err.message);
    }
  });
}

export function useSocket() {
  const [connected, setConnected] = useState(_socket?.connected ?? false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const token = localStorage.getItem("ft_token");
    if (!token) return;

    const listener = (c: boolean) => { if (mountedRef.current) setConnected(c); };
    _listeners.add(listener);

    initSocket(token);
    setConnected(_socket?.connected ?? false);

    // FIX: also re-emit connected=true when already connected at mount time
    // This triggers dependent useEffects in consumers (e.g. Social) on re-mount
    if (_socket?.connected) {
      setTimeout(() => { if (mountedRef.current) setConnected(true); }, 50);
    }

    return () => {
      mountedRef.current = false;
      _listeners.delete(listener);
    };
  }, []);

  return { socket: _socket, connected };
}

export function disconnectSocket() {
  if (_socket) { _socket.disconnect(); _socket = null; _currentToken = null; }
  notifyListeners(false);
}
