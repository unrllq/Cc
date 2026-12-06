y2k-dreamy-text.tsx
"use client";

// Dependencies: npm i gsap @gsap/react
// Y2K Dreamy Bloom Text Component — Goodmotion (https://goodmotion.vercel.app/)

import React, { useRef, useMemo, type CSSProperties } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

// Register GSAP plugins safely
if (typeof window !== "undefined") {
    gsap.registerPlugin(useGSAP);
}

export interface DreamyBloomProps {
    children?: React.ReactNode;
    text?: string;
    className?: string;
    color?: string;
    fontSize?: number | string;
    fontWeight?: number | string;
    fontFamily?: string;
    letterSpacing?: number | string;
    lineHeight?: number | string;
    rimLightRadius?: number;
    maxStrokeWidth?: number;
    scaleBoost?: number;
    hoverProximity?: number;
    autoSweepDuration?: number;
    edgeBlur?: number;
    style?: CSSProperties;
}

export function DreamyBloom({
    children,
    text = "code component glow text - built by goodmotion.vercel.app",
    className = "",
    color = "#FFFFFF",
    fontSize = 58,
    fontWeight = 700,
    fontFamily = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    letterSpacing = -6,
    lineHeight = 0.85,
    rimLightRadius = 5.5,
    maxStrokeWidth = 6,
    scaleBoost = 1.21,
    hoverProximity = 150,
    autoSweepDuration = 10,
    edgeBlur = 1,
    style,
}: DreamyBloomProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const contentText = typeof children === "string" ? children : text;

    // Self-contained word & character tokenizer (Free of paid SplitText plugin)
    const { wordsData, totalChars } = useMemo(() => {
        const rawLines = contentText.split("
");
        let globalIndexCounter = 0;

        const parsedLines = rawLines.map((line) => {
            const rawWords = line.split(" ");
            return rawWords.map((word, wIdx) => {
                const chars = Array.from(word).map((char) => ({
                    char,
                    globalIndex: globalIndexCounter++,
                }));
                const hasTrailingSpace = wIdx < rawWords.length - 1;
                if (hasTrailingSpace) {
                    globalIndexCounter++;
                }
                return { chars, hasTrailingSpace };
            })
        });

        return { wordsData: parsedLines, totalChars: globalIndexCounter };
    }, [contentText]);

    // Scoped lifecycle management via useGSAP
    useGSAP(
        () => {
            const container = containerRef.current;
            if (!container || totalChars === 0) return;

            const charElements = container.querySelectorAll<HTMLSpanElement>(".bloom-char");
            if (!charElements.length) return;

            // Interactive state trackers
            const sweepTracker = { progress: 0 };
            let mousePos: { x: number; y: number } | null = null;

            // 1. Concurrent Auto Sweep continuous timeline
            const sweepTimeline = gsap.to(sweepTracker, {
                progress: 1,
                duration: Math.max(1, autoSweepDuration),
                repeat: -1,
                ease: "none",
            });

            // 2. High-performance animation frame loop
            const updateFrame = () => {
                const containerRect = container.getBoundingClientRect();
                const currentProgress = sweepTracker.progress;
                const sweepCenter = currentProgress * (totalChars + 4) - 2;
                const sweepSpread = 2.4;

                charElements.forEach((charEl) => {
                    const idx = Number(charEl.dataset.index || 0);

                    // Auto Sweep Wave intensity
                    let autoFactor = 0;
                    const distToSweep = Math.abs(idx - sweepCenter);
                    if (distToSweep < sweepSpread) {
                        autoFactor = Math.cos((distToSweep / sweepSpread) * (Math.PI / 2));
                    }

                    // Hover Proximity intensity
                    let mouseFactor = 0;
                    if (mousePos) {
                        const charRect = charEl.getBoundingClientRect();
                        const charCenterX = charRect.left - containerRect.left + charRect.width / 2;
                        const charCenterY = charRect.top - containerRect.top + charRect.height / 2;
                        const dist = Math.hypot(mousePos.x - charCenterX, mousePos.y - charCenterY);

                        if (dist < hoverProximity) {
                            const norm = dist / hoverProximity;
                            mouseFactor = Math.cos((norm * Math.PI) / 2);
                        }
                    }

                    // Combined non-destructive force (clamped to 1.0)
                    const factor = Math.min(1, mouseFactor + autoFactor * 0.75);

                    // Compute dynamic optical properties
                    const strokeWidth = factor * maxStrokeWidth;
                    const scale = 1 + factor * (scaleBoost - 1);
                    const r = rimLightRadius * (1 + factor * 1.6);
                    const blurVal = edgeBlur * (0.6 + factor * 0.8);

                    // Apply visual styling directly
                    charEl.style.transform = `scale(${scale})`;
                    charEl.style.webkitTextStroke = `${strokeWidth}px ${color}`;
                    charEl.style.filter = `blur(${blurVal}px)`;
                    charEl.style.textShadow = `
                        0 0 ${r * 0.25}px ${color},
                        0 0 ${r * 0.55}px ${color},
                        0 0 ${r * 1.05}px ${color},
                        0 0 ${r * 1.65}px ${color},
                        0 0 ${r * 2.4}px rgba(255, 255, 255, ${0.8 + factor * 0.2})
                    `;
                });
            };

            gsap.ticker.add(updateFrame);

            // Pointer event handlers scoped to container
            const handlePointerMove = (e: PointerEvent) => {
                const rect = container.getBoundingClientRect();
                mousePos = {
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top,
                };
            };

            const handlePointerLeave = () => {
                mousePos = null;
            };

            container.addEventListener("pointermove", handlePointerMove);
            container.addEventListener("pointerleave", handlePointerLeave);

            // Strict cleanup on unmount
            return () => {
                sweepTimeline.kill();
                gsap.ticker.remove(updateFrame);
                container.removeEventListener("pointermove", handlePointerMove);
                container.removeEventListener("pointerleave", handlePointerLeave);
            };
        },
        { scope: containerRef, dependencies: [totalChars, autoSweepDuration, maxStrokeWidth, scaleBoost, rimLightRadius, edgeBlur, hoverProximity, color] }
    );

    const formattedFontSize = typeof fontSize === "number" ? `${fontSize}px` : fontSize;
    const formattedLetterSpacing = typeof letterSpacing === "number" ? `${letterSpacing}px` : letterSpacing;

    return (
        <div
            ref={containerRef}
            className={`bloom-text-container ${className}`}
            style={{
                position: "relative",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                cursor: "default",
                userSelect: "none",
                textAlign: "center",
                padding: "24px",
                background: "transparent",
                boxSizing: "border-box",
                width: "100%",
                height: "auto",
                ...style,
            }}
        >
            <div
                className="bloom-text-wrapper"
                style={{
                    position: "relative",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily,
                    fontSize: formattedFontSize,
                    fontWeight,
                    letterSpacing: formattedLetterSpacing,
                    lineHeight,
                    color,
                    background: "transparent",
                    width: "100%",
                }}
            >
                {wordsData.map((lineWords, lineIndex) => (
                    <div
                        key={lineIndex}
                        style={{
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "center",
                            alignItems: "center",
                            width: "100%",
                        }}
                    >
                        {lineWords.map((wordObj, wordIndex) => (
                            <span
                                key={wordIndex}
                                style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    whiteSpace: "nowrap",
                                }}
                            >
                                {wordObj.chars.map((item, charIndex) => (
                                    <span
                                        key={charIndex}
                                        data-index={item.globalIndex}
                                        className="bloom-char"
                                        style={{
                                            position: "relative",
                                            display: "inline-block",
                                            color,
                                            paintOrder: "stroke fill",
                                            transformOrigin: "center center",
                                            willChange: "transform, text-shadow, filter, -webkit-text-stroke",
                                            transition: "transform 0.08s ease-out, -webkit-text-stroke 0.08s ease-out, text-shadow 0.08s ease-out, filter 0.08s ease-out",
                                        }}
                                    >
                                        {item.char}
                                    </span>
                                ))}
                                {wordObj.hasTrailingSpace && (
                                    <span style={{ display: "inline-block", width: "0.28em" }}>
                                        &nbsp;
                                    </span>
                                )}
                            </span>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}

// Dual export for flexible consumer imports
export default DreamyBloom;

demo.tsx
"use client";

import React, { useState, useEffect } from "react";
import DreamyBloom from "@/components/ui/y2k-dreamy-text";

export function Y2KDreamyTextGlowDemo() {
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : 1200
  );

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isMobile = windowWidth < 768;
  const isTablet = windowWidth >= 768 && windowWidth < 1024;
  const isDesktop = windowWidth >= 1024;

  const mainTitleFontSize = isMobile ? 50 : 80;
  const subTitleFontSize = isMobile ? 24 : 40;

  const title1Width = isDesktop ? "1068px" : isTablet ? "640px" : "100%";
  const width700 = windowWidth < 700 ? "100%" : "700px";

  const title1Text = isDesktop
    ? "code component
glow text - built by goodmotion.vercel.app"
    : "code component
glow text - built by goodmotion";

  const establishmentText =
    "Establishment of the prison system. After being constructed
by incarcerated people, Sing Sing
opens in New York. It is infamous
for its harsh conditions.";

  const title2Text =
    "The first public and separate woman's prison
“Who Would Believe a Prisoner?” Indiana Women’s Carceral Institutions, 1848–1920";

  return (
    <div
      style={{
        backgroundColor: "#000000",
        color: "#FFFFFF",
        minHeight: "100vh",
        width: "100%",
        position: "relative",
        boxSizing: "border-box",
        paddingLeft: isMobile ? "16px" : "24px",
        paddingRight: isMobile ? "16px" : "24px",
        overflowX: "hidden",
      }}
    >
      {/* Header */}
      <header
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          paddingLeft: isMobile ? "16px" : "24px",
          paddingRight: isMobile ? "16px" : "24px",
          paddingTop: "16px",
          paddingBottom: "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          backgroundColor: "#000000",
        }}
      >
        <div style={{ width: 120, height: 60, display: "flex", alignItems: "center" }}>
          <DreamyBloom
            text="logoglow"
            fontSize={32}
            letterSpacing={-2}
            rimLightRadius={1}
            hoverProximity={50}
            edgeBlur={1}
            style={{ width: 120, height: 60, padding: 0 }}
          />
        </div>

        <button
          type="button"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 16px",
            borderRadius: "9999px",
            border: "1px solid #FFFFFF",
            backgroundColor: "transparent",
            color: "#FFFFFF",
            fontSize: "16px",
            fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
            fontWeight: 700,
            letterSpacing: "-0.08em",
            lineHeight: 1,
            cursor: "pointer",
          }}
        >
          <span>MENU</span>
          <span style={{ fontSize: "16px", lineHeight: 1 }}>≡</span>
        </button>
      </header>

      {/* Main Content */}
      <main
        style={{
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          paddingTop: isMobile ? "200px" : "270px",
          paddingBottom: "80px",
          boxSizing: "border-box",
        }}
      >
        {/* Title 1 */}
        <div
          style={{
            marginBottom: "48px",
            width: title1Width,
            maxWidth: "100%",
            display: "flex",
            justifyContent: "center",
            boxSizing: "border-box",
          }}
        >
          <DreamyBloom
            text={title1Text}
            fontSize={mainTitleFontSize}
            style={{ padding: 0, width: "100%" }}
          />
        </div>

        {/* Text Establishment */}
        <div
          style={{
            marginBottom: "48px",
            width: width700,
            maxWidth: "100%",
            display: "flex",
            justifyContent: "center",
            boxSizing: "border-box",
          }}
        >
          <DreamyBloom
            text={establishmentText}
            fontSize={mainTitleFontSize}
            style={{ padding: 0, width: "100%" }}
          />
        </div>

        {/* Khối Card xanh giữa trang */}
        <div
          style={{
            marginBottom: "48px",
            width: width700,
            maxWidth: "100%",
            display: "flex",
            justifyContent: "center",
            boxSizing: "border-box",
          }}
        >
          <img
            src="https://cdn.21st.dev/assets/mirror/95/957f006a9f2dd878417b490ab2b6215ffde274f923e213e68ec5cf924096a854.png"
            alt="Config India Banner"
            style={{
              width: "100%",
              height: "auto",
              display: "block",
            }}
          />
        </div>

        {/* Text 1997 */}
        <div
          style={{
            marginBottom: "8px",
            width: "100%",
            display: "flex",
            justifyContent: "center",
          }}
        >
          <DreamyBloom
            text="1997"
            fontSize={subTitleFontSize}
            style={{ padding: 0 }}
          />
        </div>

        {/* Text The Indiana Women's Prison */}
        <div
          style={{
            marginBottom: "28px",
            width: "100%",
            display: "flex",
            justifyContent: "center",
          }}
        >
          <DreamyBloom
            text="The Indiana Women’s Prison"
            fontSize={subTitleFontSize}
            style={{ padding: 0 }}
          />
        </div>

        {/* Title 2 */}
        <div
          style={{
            marginBottom: "32px",
            width: width700,
            maxWidth: "100%",
            display: "flex",
            justifyContent: "center",
            boxSizing: "border-box",
          }}
        >
          <DreamyBloom
            text={title2Text}
            fontSize={mainTitleFontSize}
            style={{
              padding: 0,
              width: "100%",
            }}
          />
        </div>

        {/* Khối Media cuối trang */}
        <div
          style={{
            width: isMobile ? "100%" : "550px",
            maxWidth: "100%",
            display: "flex",
            justifyContent: "center",
            boxSizing: "border-box",
          }}
        >
          <img
            src="https://cdn.21st.dev/assets/mirror/bc/bc9cba76cdd49b98f1bcdddf134b638ec4862f2f2ce6d73051eeef2eee8389fb.png"
            alt="Who Would Believe A Prisoner Book"
            style={{
              width: "100%",
              height: "auto",
              display: "block",
            }}
          />
        </div>
      </main>
    </div>
  );
}

export default Y2KDreamyTextGlowDemo;


/* ===== Install NPM dependencies: =====

```bash
gsap, @gsap/react
```



*/