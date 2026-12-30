import { useEffect, useState } from 'react';

let listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;
let currentNow = Date.now();

function start(): void {
  if (timer) return;
  timer = setInterval(() => {
    currentNow = Date.now();
    listeners.forEach((listener) => listener());
  }, 1000);
}

function stop(): void {
  if (listeners.size === 0 && timer) {
    clearInterval(timer);
    timer = null;
  }
}

/** One ticker for the whole feature; every countdown subscribes to it. */
export function useNowSeconds(): number {
  const [now, setNow] = useState(currentNow);

  useEffect(() => {
    const listener = () => setNow(currentNow);
    listeners.add(listener);
    start();
    listener();
    return () => {
      listeners.delete(listener);
      stop();
    };
  }, []);

  return now;
}
