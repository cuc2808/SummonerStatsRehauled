import { useLayoutEffect, useRef } from "react";

// Keep a profile name within its card, including after fonts load or the card resizes.
export default function useFitText(text) {
  const nameRef = useRef(null);
  useLayoutEffect(() => {
    const name = nameRef.current;
    const updateNameSize = () => {
      name.style.removeProperty("font-size");
      name.style.whiteSpace = "nowrap";

      const defaultSize = parseFloat(getComputedStyle(name).fontSize);
      const minSize = defaultSize * 0.65;
      const text = document.createRange();
      text.selectNodeContents(name);
      let size = defaultSize;
      while (
        text.getBoundingClientRect().width > name.getBoundingClientRect().width &&
        size > minSize
      ) {
        size = Math.max(minSize, size - 1);
        name.style.fontSize = `${size}px`;
      }

      name.style.removeProperty("white-space");
    };

    const observer = new ResizeObserver(updateNameSize);
    observer.observe(name.parentElement);
    observer.observe(name.closest("section"));
    document.fonts.addEventListener("loadingdone", updateNameSize);
    updateNameSize();

    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", updateNameSize);
    };
  }, [text]);
  return nameRef;
}
