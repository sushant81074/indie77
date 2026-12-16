import { useCallback, useEffect, useState } from "react";

// Seconds-remaining countdown that can be restarted.
export function useCountdown(seconds) {
  const [remaining, setRemaining] = useState(seconds);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    setRemaining(seconds);
    const interval = setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          clearInterval(interval);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [seconds, cycle]);

  const restart = useCallback(() => setCycle((value) => value + 1), []);

  return { remaining, isDone: remaining === 0, restart };
}
