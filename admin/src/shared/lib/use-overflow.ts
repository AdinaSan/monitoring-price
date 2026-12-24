import { useLayoutEffect, useRef, useState } from "react";

/** Округление субпикселей: на пиксель больше — ещё не «не помещается». */
const TOLERANCE_PX = 1;

/** Высота содержимого и помещается ли оно в прокручиваемую область; следит за изменением размеров. */
export function useOverflow() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ height: 0, overflows: false });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;
    const measure = () => {
      const height = content.offsetHeight;
      const overflows = height > scroller.clientHeight + TOLERANCE_PX;
      setSize((previous) =>
        previous.height === height && previous.overflows === overflows
          ? previous
          : { height, overflows },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return { scrollerRef, contentRef, ...size };
}
