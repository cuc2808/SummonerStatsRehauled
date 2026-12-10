import { useEffect, useRef } from "react";

export default function Background({ imageName, positionTop, positionLeft, opacity, height, width, centerOpacity, borderOpacity, gradientType }) {
    const imageRef = useRef(null);
    const backgroundUrl = `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${imageName}.jpg`;

    useEffect(() => {
        const image = imageRef.current;
        const updateMaskSize = () => {
            if (!image.naturalWidth || !image.naturalHeight) return;

            const scale = Math.min(
                image.clientWidth / image.naturalWidth,
                image.clientHeight / image.naturalHeight
            );
            image.style.setProperty(
                "--layer-back-mask-size",
                `${image.naturalWidth * scale}px ${image.naturalHeight * scale}px`
            );
        };

        const observer = new ResizeObserver(updateMaskSize);
        observer.observe(image);
        image.addEventListener("load", updateMaskSize);
        updateMaskSize();

        return () => {
            observer.disconnect();
            image.removeEventListener("load", updateMaskSize);
        };
    }, []);

    const top = positionTop || "-5%";
    const left = positionLeft || "40%";
    const imgOpacity = opacity || "0.4";
    const imgHeight = height || "70%";
    const imgWidth = width || "70%";
    const imgCenterOpacity = centerOpacity || "20%";
    const imgBorderOpacity = borderOpacity || "70%";
    const gradient = gradientType ? gradientType : `radial-gradient(ellipse at center, #000 ${imgCenterOpacity}, transparent ${imgBorderOpacity})`; 

    return (
        <img
            ref={imageRef}
            className="layer-back"
            src={backgroundUrl}
            alt=""
            aria-hidden="true"
            style={{
              "--layer-back-width": imgWidth,
              "--layer-back-height": imgHeight,
              "--layer-back-top": top,
              "--layer-back-left": left,
              "--layer-back-opacity": imgOpacity,
              "--layer-back-mask":
                gradient,
            }}
          />
    );
}