import { useCallback, useEffect, useRef, useState } from "react";
import type { StageStatus } from "@/types/domain";

/**
 * Drives the staged "execution" animation: stages flip pending → running →
 * complete one-by-one, giving the felt sense of a pipeline running rather than
 * a result snapping into place. Restarts whenever `runKey` changes.
 *
 * Per-node dwell time is loosely scaled by the real backend phase seconds so
 * heavier phases linger slightly longer, but is clamped to a watchable range.
 */
export function usePipelineAnimation(count: number, runKey: string | number, phaseSeconds: (number | null)[]) {
  const [statuses, setStatuses] = useState<StageStatus[]>(() => Array(count).fill("pending"));
  const [activeIndex, setActiveIndex] = useState(-1);
  const [running, setRunning] = useState(false);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const play = useCallback(() => {
    clear();
    setStatuses(Array(count).fill("pending"));
    setActiveIndex(-1);
    setRunning(true);

    let elapsed = 200;
    for (let i = 0; i < count; i++) {
      const startAt = elapsed;
      const dwell = Math.max(170, Math.min(460, 200 + (phaseSeconds[i] ?? 0) * 1000 * 6));

      timers.current.push(
        window.setTimeout(() => {
          setActiveIndex(i);
          setStatuses((prev) => {
            const next = [...prev];
            next[i] = "running";
            return next;
          });
        }, startAt),
      );
      timers.current.push(
        window.setTimeout(() => {
          setStatuses((prev) => {
            const next = [...prev];
            next[i] = "complete";
            return next;
          });
          if (i === count - 1) {
            setRunning(false);
            setActiveIndex(-1);
          }
        }, startAt + dwell),
      );
      elapsed = startAt + dwell;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, runKey]);

  useEffect(() => {
    play();
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey]);

  return { statuses, activeIndex, running, replay: play };
}
