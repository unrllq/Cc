glass-peaks.tsx
"use client";

// Glass Peaks by Louis Studios.
// 200 more hand-made React components at https://studios.lou15.com/?ref=21st-code

import * as React from "react";

export interface GlassPeaksProps {
  /** Headline lines, top to bottom. Each entry is one line; long lines wrap on narrow screens. Pass an empty array to hide the headline. */
  headline?: string[];
  /** Tag used for the headline. Use "h1" when the hero opens the page. */
  headlineAs?: "h1" | "h2" | "h3" | "p";
  /** Content placed under the headline and above the peaks, for example buttons or a short line of copy. */
  children?: React.ReactNode;
  /** Peak colours, left to right. Six is the designed set; any other count is interpolated across the peaks. */
  colors?: string[];
  /** Backdrop colour behind the light. */
  background?: string;
  /** Sheen that catches the flanks and rims of every peak, mixed into the light. */
  sheen?: string;
  /** Headline colour. */
  textColor?: string;
  /** Font stack for the headline. */
  font?: string;
  /** Number of peaks, 1 to 12. Six is the designed arrangement. */
  peaks?: number;
  /** Arrangement seed. 0 is the designed arrangement; any other whole number varies heights, widths and timing. */
  seed?: number;
  /** Motion speed. 1 is the designed pace, 0 holds the resting frame. */
  speed?: number;
  /** Light intensity. 1 is the designed exposure; lower is dimmer and deeper, higher is brighter and paler. */
  intensity?: number;
  /** Raise the peaks nearest the pointer a little. */
  interactive?: boolean;
  /** Drive the clock yourself, in seconds. The motion loops every 10 seconds; 0 is the resting frame. For stills, video and tests. */
  time?: number;
  /** Minimum height of the hero, in px or any CSS length. */
  minHeight?: number | string;
  /** Extra class on the outer element. */
  className?: string;
  /** Extra style on the outer element. The root fills its container (width and height 100%) and never gets shorter than minHeight. */
  style?: React.CSSProperties;
}

const DEFAULT_HEADLINE = ["Components", "with a pulse."];
const DEFAULT_COLORS = ["#3dff6a", "#00d2ff", "#09c1ff", "#2710ff", "#4600ff", "#ff725c"];
const DEFAULT_SHEEN = "#fff100";
/** Shared lights every peak mixes in: a pale wash that gathers toward the base, and a soft light along each left rim. */
const BASE_LIGHT = "#ffcdf1";
const RIM_LIGHT = "#ffceb9";
/** Headline cap top sits at 16.9% of the hero height; this is the gap from the line box top to the cap top, in em. */
const HEAD_TOP = 0.2;
const DEFAULT_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", "Inter", "Segoe UI", Roboto, Arial, sans-serif';

/* ------------------------------------------------------------------ */
/* Geometry, measured from the reference and fitted against it.        */
/* Units are reference pixels on a 2400 by 1600 stage, y pointing down. */
/* Each peak is one closed outline: apex x, apex y, then 256 horizontal */
/* offsets from the apex sampled at even steps of q, where the depth   */
/* below the apex is q * q. Negative q walks the left side (flank,     */
/* skirt, heel), positive q the right side (flank, sweep, toe, curl).  */
/* ------------------------------------------------------------------ */
const STAGE_W = 2400;
const STAGE_H = 1600;
const QMAX = Math.sqrt(1300);
const NS = 256;
const NQ = 1024;
const MAXF = 12;
const LOOP = 10;

type Outline = [number, number, number[]];
const OUTLINES: Outline[] = [
  [140.3, 1106.6, [-269, -273.1, -277.1, -281.1, -285.1, -289, -292.9, -296.8, -300.6, -304.4, -308.2, -311.9, -315.6, -319.3, -323, -326.6, -330.2, -333.7, -337.2, -340.7, -344.2, -347.6, -351, -354.3, -357.7, -361, -364.2, -367.5, -370.7, -373.8, -377, -380.1, -383.1, -386.2, -389.2, -392.2, -395.1, -398, -400.9, -403.7, -406.6, -409.3, -412.1, -415.1, -418, -421, -423.7, -426.3, -428.5, -430.4, -432.1, -433.8, -435.5, -436.9, -438.2, -439.2, -440, -440.3, -440.3, -439.8, -439.1, -438.1, -436.9, -435.4, -433.9, -432.1, -429.5, -425.6, -420.5, -414.5, -407.8, -400.6, -393, -384.4, -373.5, -360.6, -346.4, -331.5, -316.5, -300, -281.2, -261.7, -243.1, -226.5, -212.6, -199.7, -187.7, -176.5, -166.2, -156.6, -148, -140.1, -133.5, -127.4, -121.5, -116, -110.7, -105.6, -100.8, -96.2, -91.8, -87.6, -83.6, -79.7, -76, -72.4, -69, -65.6, -62.3, -59, -55.8, -52.6, -49.5, -46.4, -43.2, -40.1, -37, -33.9, -30.7, -27.5, -24.3, -21.1, -17.9, -14.7, -11.4, -8.1, -4.9, -1.6, 1.6, 4.8, 8.1, 11.2, 14.4, 17.4, 20.4, 23.4, 26.3, 29, 31.7, 34.2, 36.6, 38.9, 41.1, 43, 44.8, 46.4, 47.9, 49.1, 50.1, 50.9, 51.5, 51.9, 52, 51.9, 51.6, 51.1, 50.4, 49.5, 48.5, 47.2, 45.9, 44.4, 42.8, 41.2, 39.4, 37.6, 35.8, 33.9, 32, 30.2, 28.3, 26.5, 24.8, 23.1, 21.4, 19.9, 18.4, 17, 15.8, 14.6, 13.6, 12.7, 11.9, 11.3, 10.8, 10.5, 10.4, 10.5, 10.7, 11.2, 11.9, 12.8, 14, 15.5, 17.3, 19.4, 21.9, 24.7, 27.9, 31.6, 35.8, 40.5, 45.7, 51.6, 58.1, 65.3, 72.9, 79.5, 85.5, 90.8, 95.6, 100.2, 104.3, 107.8, 110.6, 113.2, 115.5, 117.1, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7, 117.7]],
  [592.9, 913.1, [-630.2, -634.3, -638.3, -642.3, -646.3, -650.2, -654.1, -658, -661.8, -665.6, -669.4, -673.2, -676.9, -680.6, -684.2, -687.8, -691.4, -694.9, -698.5, -702, -705.4, -708.8, -712.2, -715.6, -718.9, -722.2, -725.5, -728.7, -731.9, -735.1, -738.2, -741.4, -744.5, -747.5, -750.5, -753.4, -756.7, -760.3, -763.7, -766.3, -767.7, -767.8, -767.3, -766.5, -765.3, -763.8, -761.5, -754.8, -744, -730.1, -711.7, -680.5, -642.5, -594, -542.1, -490.6, -444.7, -416.6, -398.9, -382.4, -366.6, -351.1, -336.2, -321.9, -308.3, -295.3, -283, -271.4, -260.3, -249.8, -239.8, -230.3, -221.3, -212.7, -204.5, -196.7, -189.2, -182.1, -175.4, -168.9, -162.7, -156.8, -151.2, -145.8, -140.6, -135.6, -130.9, -126.3, -122, -117.8, -113.7, -109.8, -106.1, -102.5, -99, -95.7, -92.5, -89.3, -86.3, -83.3, -80.4, -77.6, -74.9, -72.2, -69.5, -66.9, -64.2, -61.6, -58.9, -56.2, -53.5, -50.7, -47.9, -45, -42, -38.8, -35.7, -32.4, -29, -25.6, -22.2, -18.7, -15.3, -12, -8.8, -5.8, -3.2, -1, 0.9, 2.9, 5.3, 8.4, 12, 15.7, 19.2, 22.4, 25.3, 28, 30.5, 32.9, 35.3, 37.5, 39.7, 41.8, 43.8, 45.7, 47.4, 49, 50.4, 51.6, 52.6, 53.5, 54.1, 54.5, 54.8, 54.9, 54.8, 54.6, 54.3, 53.9, 53.4, 52.8, 52.2, 51.5, 50.8, 50.1, 49.4, 48.7, 47.9, 47.2, 46.5, 45.9, 45.3, 44.7, 44.2, 43.7, 43.3, 43, 42.7, 42.6, 42.5, 42.6, 42.8, 43.1, 43.5, 44.1, 44.8, 45.8, 46.8, 48.1, 49.6, 51.3, 53.2, 55.3, 57.7, 60.4, 63.3, 66.6, 70.2, 74.1, 78.4, 83.2, 88.3, 93.9, 100, 106.6, 113.8, 121.7, 130.5, 140.1, 150.7, 162.6, 175.9, 190.8, 207.5, 226, 245.5, 264.7, 281.1, 291.8, 301.4, 306, 308.7, 311.3, 313.1, 312.6, 310.8, 308.2, 303, 295.8, 288.1, 278.9, 269.2, 259.8, 250.4, 240.9, 231.3, 221.6, 211.8, 202, 192, 182, 171.9, 161.6, 151.3, 140.9, 130.5, 119.9, 109.2, 98.5, 87.6, 76.7, 65.7, 54.6, 43.4, 32.1]],
  [998.3, 753.9, [-84.4, -104.7, -124.9, -144.9, -164.7, -184.4, -203.9, -223.2, -242.4, -261.5, -280.3, -299, -317.6, -336, -354.2, -372.3, -390.2, -408, -425.6, -443, -460.3, -477.4, -493.8, -510.4, -530.1, -552.8, -574.6, -596.2, -617.5, -638.6, -660.6, -679.8, -694.2, -705.6, -714.4, -722.3, -729.8, -736.8, -742.7, -749.3, -758.1, -770.9, -790.8, -782.1, -744.8, -682.2, -629.3, -581.9, -539.9, -503.2, -469.8, -437.9, -404.6, -372.4, -347.9, -334.6, -322.6, -311, -299.9, -289.3, -279.3, -269.6, -260.4, -251.5, -242.9, -234.7, -226.7, -219.1, -211.7, -204.6, -197.8, -191.3, -185, -179, -173.2, -167.7, -162.4, -157.3, -152.5, -147.8, -143.3, -139.1, -135, -131.1, -127.3, -123.7, -120.2, -116.9, -113.7, -110.6, -107.6, -104.7, -101.9, -99.1, -96.5, -93.8, -91.3, -88.7, -86.2, -83.7, -81.2, -78.8, -76.3, -73.8, -71.3, -68.7, -66.2, -63.5, -60.9, -58.1, -55.3, -52.5, -49.6, -46.6, -43.5, -40.4, -37.3, -34, -30.8, -27.5, -24.2, -20.9, -17.6, -14.4, -11.1, -7.9, -4.7, -1.6, 1.6, 4.7, 7.7, 10.7, 13.7, 16.7, 19.6, 22.5, 25.3, 28.1, 30.9, 33.5, 36.1, 38.6, 41, 43.3, 45.5, 47.5, 49.3, 51, 52.6, 54, 55.2, 56.2, 57.1, 57.9, 58.5, 59, 59.4, 59.6, 59.8, 59.9, 60, 60, 59.9, 59.8, 59.8, 59.7, 59.5, 59.4, 59.3, 59.2, 59.2, 59.1, 59.1, 59.2, 59.3, 59.4, 59.7, 60, 60.4, 60.9, 61.5, 62.2, 63.1, 64, 65.1, 66.3, 67.7, 69.2, 70.9, 72.8, 74.8, 77.1, 79.5, 82.2, 85.1, 88.3, 91.7, 95.4, 99.4, 103.8, 108.5, 113.5, 119.1, 125, 131.4, 138.4, 146, 154.1, 163, 172.6, 183.1, 194.5, 206.9, 220.5, 235.7, 253.1, 273.1, 296.2, 321.7, 347.1, 369.1, 384.8, 393.9, 397.8, 398.9, 398.3, 395.8, 390.6, 384.5, 380.4, 375.5, 369.5, 360.2, 349, 336.4, 323.2, 310.2, 297.2, 284, 270.7, 257.2, 243.7, 230, 216.2, 202.3, 188.2, 174.1, 159.8, 145.4, 130.9, 116.3, 101.5, 86.6, 71.7, 56.5, 41.3]],
  [1366.2, 682.6, [-355.6, -360.6, -365.7, -370.7, -375.6, -380.5, -385.4, -390.3, -395.1, -399.8, -404.5, -409.2, -413.9, -418.4, -423, -427.5, -431.7, -436, -440.8, -446.6, -453.3, -461.1, -469.8, -478.3, -486.5, -494, -502.1, -511.6, -522, -533.2, -545.6, -560.2, -570.8, -578, -581.1, -572.6, -556.3, -530.6, -503.6, -476.5, -453.7, -435.5, -417.3, -396.8, -379.5, -368.4, -359.1, -348.6, -337.3, -325.8, -314.2, -302.7, -291.7, -281.1, -271.4, -262.7, -254.5, -246.4, -238.5, -230.8, -223.4, -216.3, -209.4, -202.9, -196.7, -190.7, -185, -179.6, -174.4, -169.4, -164.6, -160, -155.6, -151.4, -147.3, -143.3, -139.5, -135.9, -132.4, -129.1, -125.9, -122.8, -119.9, -117.1, -114.5, -111.9, -109.4, -107.1, -104.8, -102.6, -100.4, -98.3, -96.2, -94.1, -92.1, -90, -87.9, -85.8, -83.7, -81.6, -79.4, -77.2, -74.9, -72.6, -70.2, -67.8, -65.2, -62.7, -60.1, -57.4, -54.6, -51.8, -49, -46, -43.1, -40, -37, -33.9, -30.7, -27.5, -24.3, -21.1, -17.9, -14.6, -11.3, -8.1, -4.8, -1.6, 1.6, 4.8, 7.9, 11.1, 14.1, 17.1, 20.1, 23, 25.8, 28.5, 31.2, 33.7, 36.2, 38.6, 40.9, 43, 45.1, 47.1, 48.9, 50.7, 52.3, 53.8, 55.3, 56.6, 57.8, 58.9, 59.9, 60.8, 61.6, 62.3, 63, 63.6, 64.2, 64.7, 65.1, 65.6, 66, 66.4, 66.9, 67.4, 67.9, 68.4, 69.1, 69.7, 70.5, 71.3, 72.2, 73.2, 74.3, 75.4, 76.7, 78.1, 79.5, 81.1, 82.9, 84.7, 86.7, 88.9, 91.2, 93.6, 96.3, 99.1, 102.2, 105.5, 109, 112.8, 116.8, 121.2, 125.8, 130.8, 136.1, 141.9, 148, 154.5, 161.5, 169, 177, 185.6, 194.8, 204.8, 215.7, 227.6, 240.6, 254.9, 270.7, 288.3, 308.2, 331.3, 359, 391.7, 425.7, 453.6, 470.5, 479.3, 484.4, 487, 487.5, 486.1, 482.8, 477.5, 469.4, 457.4, 440, 417.3, 386.9, 350.9, 309.3, 269, 235.5, 209.1, 185.1, 159.8, 134.2, 108.3, 82.3, 56, 29.5, 2.8, -24.2, -51.4, -78.8, -106.4, -134.3, -162.4, -190.7, -219.3, -248.1, -277.1]],
  [1723.3, 723, [-269.1, -270.6, -272.1, -273.6, -275.1, -276.6, -278, -279.5, -280.9, -282.3, -283.8, -285.2, -286.5, -287.9, -289.3, -290.7, -292, -293.3, -294.7, -296, -297.3, -298.6, -299.8, -301, -302.1, -303.1, -303.9, -304.4, -305.1, -305.9, -307, -309.1, -312.7, -317.8, -324.3, -332.5, -339, -338.9, -337.7, -333.3, -323.8, -315, -306, -294.8, -280, -267, -256.7, -248.1, -241.1, -235.1, -228.9, -222.5, -216.1, -209.7, -203.5, -197.5, -191.8, -186.4, -181.3, -176.2, -171.3, -166.5, -161.8, -157.4, -153.1, -148.9, -145, -141.2, -137.6, -134.1, -130.9, -127.8, -124.8, -122, -119.3, -116.8, -114.4, -112.1, -109.9, -107.8, -105.8, -103.9, -102.1, -100.3, -98.7, -97, -95.5, -93.9, -92.5, -91, -89.6, -88.2, -86.8, -85.4, -84, -82.5, -81, -79.5, -77.9, -76.3, -74.6, -72.8, -70.9, -68.9, -66.8, -64.6, -62.3, -59.9, -57.5, -54.9, -52.3, -49.6, -46.8, -43.9, -41, -38.1, -35.1, -32.1, -29.1, -26, -23, -19.9, -16.8, -13.7, -10.7, -7.6, -4.5, -1.5, 1.5, 4.5, 7.5, 10.4, 13.3, 16.2, 19, 21.8, 24.5, 27.2, 29.8, 32.3, 34.8, 37.2, 39.5, 41.7, 43.9, 45.9, 47.9, 49.8, 51.5, 53.2, 54.7, 56.2, 57.6, 58.8, 60.1, 61.2, 62.3, 63.4, 64.4, 65.4, 66.5, 67.5, 68.6, 69.7, 70.9, 72.2, 73.5, 74.9, 76.4, 77.9, 79.6, 81.3, 83.1, 85, 87, 89.1, 91.3, 93.6, 96.1, 98.7, 101.4, 104.3, 107.4, 110.7, 114.1, 117.8, 121.8, 125.9, 130.4, 135.1, 140.2, 145.5, 151.2, 157.3, 163.8, 170.6, 177.9, 185.7, 194, 202.8, 212.2, 222.4, 233.3, 245.3, 258.3, 272.8, 288.8, 306.6, 326.7, 349.8, 377.5, 414.1, 463, 508.1, 531.9, 542.8, 549.8, 554.2, 556.5, 557.1, 556, 553.2, 548.3, 541.1, 531.1, 514, 485.3, 455.3, 427, 400.4, 376.8, 354.9, 334.5, 313.2, 295.7, 280.8, 268, 255.3, 242.1, 228.8, 215.4, 201.8, 188.1, 174.3, 160.4, 146.4, 132.2, 117.9, 103.6, 89, 74.4, 59.7, 44.8, 29.8, 14.7, -0.6]],
  [2093.8, 855.1, [-402.6, -397.5, -392.5, -387.5, -382.5, -377.6, -372.7, -367.9, -363.1, -358.4, -353.6, -349, -344.3, -339.7, -335.2, -330.6, -326.2, -321.7, -317.3, -313, -308.7, -304.4, -300.1, -295.9, -291.8, -287.9, -283.9, -279.6, -274.9, -269.7, -264.3, -258.8, -253.1, -247.3, -241.4, -235.6, -229.7, -223.9, -218.1, -212.4, -206.9, -201.3, -195.4, -189.4, -184.1, -179.4, -174.2, -167.8, -162.1, -158, -154.5, -150.5, -146.2, -141.4, -135, -128.4, -123.4, -119.3, -116.2, -114.1, -112.7, -111.4, -109.7, -105, -102.7, -100.5, -98.1, -95.9, -94, -92.5, -91, -89.7, -88.5, -87.3, -86.2, -85.1, -84.1, -83.2, -82.3, -81.5, -80.8, -80.1, -79.5, -78.9, -78.3, -77.8, -77.3, -76.8, -76.4, -75.9, -75.4, -74.8, -74.2, -73.6, -72.9, -72.1, -71.2, -70.3, -69.2, -68.1, -66.8, -65.5, -64, -62.5, -60.8, -59, -57.1, -55.1, -53, -50.8, -48.5, -46.1, -43.7, -41.1, -38.5, -35.9, -33.1, -30.4, -27.6, -24.7, -21.8, -18.9, -16, -13.1, -10.2, -7.2, -4.3, -1.4, 1.5, 4.3, 7.2, 9.9, 12.7, 15.4, 18.1, 20.7, 23.2, 25.7, 28.2, 30.6, 32.9, 35.1, 37.3, 39.5, 41.5, 43.6, 45.5, 47.4, 49.3, 51.1, 52.9, 54.7, 56.4, 58.1, 59.8, 61.5, 63.3, 65, 66.9, 68.7, 70.6, 72.6, 74.6, 76.8, 79, 81.3, 83.8, 86.3, 89, 91.8, 94.7, 97.8, 101.1, 104.5, 108.1, 111.8, 115.8, 120, 124.5, 129.1, 134.1, 139.3, 144.9, 150.8, 157, 163.6, 170.6, 178, 185.8, 194.2, 203.2, 212.8, 223.1, 234.3, 246.4, 259.7, 274.2, 290.3, 307.7, 324.8, 342.2, 360.6, 379.6, 397.5, 414.4, 430.4, 444.1, 455.4, 465.7, 474.4, 480.9, 485.8, 490.3, 493.8, 495.9, 496.1, 495.4, 494.1, 492.5, 490.3, 486, 479.5, 471.8, 463.8, 454.3, 443.5, 432.4, 421.6, 411, 400.2, 389.3, 378.3, 367.2, 356, 344.7, 333.3, 321.8, 310.2, 298.5, 286.6, 274.7, 262.6, 250.5, 238.2, 225.9, 213.4, 200.8, 188.1, 175.3, 162.4, 149.4, 136.3, 123.1, 109.7, 96.3, 82.8]],
];

/**
 * Per peak shading, fitted: left rim, right rim, depth where the left flank starts to soften, outer glow, left sheen, right sheen,
 * then how the base of the peak mixes its own colour with the shared base light, how the left rim mixes its colour with the rim light,
 * how much light the peak emits, how it brightens with depth, how fast its left rim fades (per 1000 px),
 * how much its edge darkens the light behind it, how strongly it takes the shadow of the peaks before it,
 * how far it leans toward its own hue at the tip and at the base, how bright a line it carries where it crosses
 * the peaks before it, how much it darkens toward its base, and how soft its edge is.
 */
type PeakLook = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
const PEAK_LOOK: PeakLook[] = [
  [0.6701, 2.9402, 400.0, 0.8702, 0.0135, 45.3137, 0.159, 0.2866, 0.0368, 0.672, 0.19682, -1.5943, 0.0046, 0.3, 0.8399, 0, 0.6091, 0.01, 2.1471, 3.702],
  [3.1807, 0.406, 323.2, 0.5843, 5.1605, 29.75, 1.0476, 0.2304, 0.0988, 0.2873, 0.15551, -0.9385, 20.6486, 0.1298, 13.1506, 0.4281, 0, 0.0099, 1.6129, 1.0852],
  [3.681, 0.9055, 350.3, 0.5181, 1.8032, 0.0026, 0.052, 0.2024, 0.1316, 0.1962, 0.26016, 1.7182, 18.735, 4.7882, 9.1195, 0, 0.4262, 0.0091, 0.9462, 2.2698],
  [5.4889, 1.2792, 397.8, 0.3096, 0.001, 10.8917, 0.4833, 0.016, 0.2693, 0.0965, 0.23883, 0.3025, 17.6299, 1.6008, 8.5802, 0, 0, 1.4905, 1.9285, 1.4954],
  [5.5838, 1.5932, 385.2, 0.337, 9.3942, 0.0041, 0.672, 0.0917, 0.366, 0.0962, 0.16524, 2.8325, 15.2281, 1.0252, 2.7453, 0, 0, 0.0123, 0.2246, 1.6305],
  [1.0527, 2.3345, 274.7, 0.799, 13.6757, 0.0463, 0.8312, 0.026, 0.0165, 0.7378, 0.23744, 2.0114, 15.2868, 2.147, 3.3106, 0, 0, 0.006, 0.5601, 1.6132],
];

/** Shared light model, fitted. */
const LOOK = {
  sheenGain: 0.0067,
  b0: 2.1299,
  wR: 27.64,
  wS: 514.8,
  kS: 0.1474,
  ash: 0.0825,
  wsh: 102.69,
  wg1: 47.24,
  wg2: 582.96,
  r2: 1.608,
  p: 5.6405,
  sat: 1.0238,
  tau: 0.8838,
  wp: 60.0,
  wrl: 16.0,
  rlc: 0.1665,
  wcs: 0.532,
  rimGain: 0.12769,
  tB: 511.6,
  pulseW: 95,
  pulseSheen: 1.2,
};

/* ------------------------------------------------------------------ */
/* Colour                                                              */
/* ------------------------------------------------------------------ */
type RGB = [number, number, number];
let probe: CanvasRenderingContext2D | null = null;
function parseColor(c: string, fallback: RGB): RGB {
  const s = c.trim();
  let m = /^#([0-9a-f]{3,8})$/i.exec(s);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split("").map((x) => x + x).join("");
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(s);
  if (m) return [+m[1] / 255, +m[2] / 255, +m[3] / 255];
  if (typeof document !== "undefined") {
    probe = probe || document.createElement("canvas").getContext("2d");
    if (probe) {
      probe.fillStyle = "#000000"; // ls:keep
      probe.fillStyle = s;
      const v = String(probe.fillStyle);
      if (v !== s) return parseColor(v, fallback);
    }
  }
  return fallback;
}
const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
/** Curve from a palette colour (linear, relative to its strongest channel) to emitted light. */
const EMIT_CURVE = 2.2;

/* ------------------------------------------------------------------ */
/* Peak set: the measured six, or an interpolated, seeded variation.   */
/* ------------------------------------------------------------------ */
interface Peak {
  ax: number;
  ay: number;
  hs: number;
  q: Float32Array;
  look: PeakLook;
  color: RGB;
  base: RGB;
  rim: RGB;
  phase: number;
  sway: number;
  pulseAt: number;
  pulseAmp: number;
}
function rand(seed: number, i: number, k: number) {
  let h = Math.imul(seed * 374761393 + i * 668265263 + k * 2147483647, 1274126177) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1103515245) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const PULSE_ORDER = [2, 5, 0, 3, 1, 4];
const BASE_LIN = parseColor(BASE_LIGHT, [0.5, 0.5, 1]).map(toLin) as RGB;
const RIM_LIN = parseColor(RIM_LIGHT, [1, 0.8, 0.9]).map(toLin) as RGB;
function buildPeaks(count: number, seed: number, colors: RGB[]): Peak[] {
  const n = Math.max(1, Math.min(MAXF, Math.round(count)));
  const base = OUTLINES.length - 1;
  const span = OUTLINES[base][0] - OUTLINES[0][0];
  const out: Peak[] = [];
  for (let j = 0; j < n; j++) {
    const u = n === 1 ? 0.5 : j / (n - 1);
    const f = u * base;
    const a = Math.min(base - 1, Math.floor(f));
    const w = f - a;
    const A = OUTLINES[a];
    const B = OUTLINES[a + 1];
    const q = new Float32Array(NS);
    const designed = n === OUTLINES.length && seed === 0;
    const hs0 = designed ? 1 : Math.max(0.65, Math.min(1.6, span / Math.max(1, n - 1) / (span / base)));
    const jitter = seed === 0 ? 0 : 1;
    const hs = hs0 * (1 + jitter * (rand(seed, j, 1) - 0.5) * 0.22);
    for (let i = 0; i < NS; i++) q[i] = (A[2][i] * (1 - w) + B[2][i] * w) * hs;
    const ax = n === OUTLINES.length ? OUTLINES[j][0] : OUTLINES[0][0] + span * u;
    const ay = A[1] * (1 - w) + B[1] * w + jitter * (rand(seed, j, 2) - 0.5) * 160;
    const la = PEAK_LOOK[a];
    const lb = PEAK_LOOK[a + 1];
    const look = la.map((v, k) => v * (1 - w) + lb[k] * w) as PeakLook;
    const cf = colors.length === 1 ? 0 : u * (colors.length - 1);
    const ca = Math.min(colors.length - 1, Math.floor(cf));
    const cb = Math.min(colors.length - 1, ca + 1);
    const cw = cf - ca;
    // A peak colour sets the hue of its light. Channels are taken relative to the strongest, so any colour
    // reads at the designed exposure, and eased by a gentle curve into the light the peak emits.
    const lin = [0, 1, 2].map((k) => toLin(colors[ca][k]) * (1 - cw) + toLin(colors[cb][k]) * cw);
    const top = Math.max(lin[0], lin[1], lin[2]);
    const color = lin.map((v) => (top > 0 ? Math.pow(v / top, 1 / EMIT_CURVE) : 0) * look[10]) as RGB;
    const deep = color.map((v, k) => v * look[6] + BASE_LIN[k] * look[7]) as RGB;
    const rimLight = color.map((v, k) => v * look[8] + RIM_LIN[k] * look[9]) as RGB;
    const order = n === 6 ? PULSE_ORDER[j] : (j * 0.618034 * 6) % 6;
    out.push({
      ax,
      ay,
      hs,
      q,
      look,
      color,
      base: deep,
      rim: rimLight,
      phase: (j * 0.173 + (seed ? rand(seed, j, 3) : 0)) % 1,
      sway: (j * 0.291 + 0.37 + (seed ? rand(seed, j, 4) : 0)) % 1,
      // Every pulse ends before the loop wraps, so time 0 is always the resting frame.
      pulseAt: Math.max(0.02, Math.min(0.74, 0.04 + order * 0.12 + (seed ? (rand(seed, j, 5) - 0.5) * 0.04 : 0))),
      pulseAmp: 1,
    });
  }
  return out;
}

/** Dense outline rows: Catmull-Rom from 256 samples to 1024. */
function denseRows(peaks: Peak[]): Float32Array[] {
  return peaks.map((pk) => {
    const s = pk.q;
    const out = new Float32Array(NQ);
    for (let i = 0; i < NQ; i++) {
      const uu = (i / (NQ - 1)) * (NS - 1);
      const k = Math.min(NS - 2, Math.floor(uu));
      const f = uu - k;
      const p0 = s[Math.max(0, k - 1)];
      const p1 = s[k];
      const p2 = s[k + 1];
      const p3 = s[Math.min(NS - 1, k + 2)];
      out[i] = 0.5 * (2 * p1 + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
    }
    return out;
  });
}
/** Outline rows for the shader, 16 bit fixed point in RG. */
function encodeTable(rows: Float32Array[]): Uint8Array {
  const data = new Uint8Array(NQ * MAXF * 4);
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < NQ; i++) {
      const e = Math.max(0, Math.min(65535, Math.round(((rows[j][i] + 2048) / 4096) * 65535)));
      const o = (j * NQ + i) * 4;
      data[o] = e >> 8;
      data[o + 1] = e & 255;
      data[o + 3] = 255;
    }
  }
  return data;
}

/* ------------------------------------------------------------------ */
/* Distance helpers: a coarse per-side distance grid for the far field  */
/* and the nearest outline point per cell as a seed for exact distances */
/* near the outline. Built once per peak set.                          */
/* ------------------------------------------------------------------ */
const GN = 64;
const GX0 = -1300;
const GW = 2600;
const GY0 = -700;
const GH = 2050;
function buildGrids(rows: Float32Array[]): { grid: Uint8Array; seed: Uint8Array } {
  const grid = new Uint8Array(GN * GN * MAXF * 4);
  const seed = new Uint8Array(GN * GN * MAXF * 4);
  const qs = new Float32Array(NQ);
  for (let i = 0; i < NQ; i++) qs[i] = -QMAX + (2 * QMAX * i) / (NQ - 1);
  const half = NQ / 2;
  const enc16 = (v: number, out: Uint8Array, o: number) => {
    const e = Math.max(0, Math.min(65535, Math.round((Math.min(v, 2048) / 2048) * 65535)));
    out[o] = e >> 8;
    out[o + 1] = e & 255;
  };
  for (let j = 0; j < rows.length; j++) {
    const tab = rows[j];
    const cx = new Float32Array(NQ);
    const cy = new Float32Array(NQ);
    for (let i = 0; i < NQ; i++) {
      cx[i] = tab[i];
      cy[i] = qs[i] * qs[i];
    }
    for (let gy = 0; gy < GN; gy++) {
      const y = GY0 + (gy * GH) / (GN - 1);
      for (let gx = 0; gx < GN; gx++) {
        const x = GX0 + (gx * GW) / (GN - 1);
        const o = ((j * GN + gy) * GN + gx) * 4;
        for (let side = 0; side < 2; side++) {
          const a = side ? half : 0;
          const b = side ? NQ : half;
          let bi = a;
          let bd = Infinity;
          for (let i = a; i < b; i += 2) {
            const dx = x - cx[i];
            const dy = y - cy[i];
            const d = dx * dx + dy * dy;
            if (d < bd) {
              bd = d;
              bi = i;
            }
          }
          const lo = Math.max(a, bi - 3);
          const hi = Math.min(b - 1, bi + 3);
          for (let i = lo; i <= hi; i++) {
            const dx = x - cx[i];
            const dy = y - cy[i];
            const d = dx * dx + dy * dy;
            if (d < bd) {
              bd = d;
              bi = i;
            }
          }
          enc16(Math.sqrt(bd), grid, o + side * 2);
          seed[o + side] = Math.round(((qs[bi] + QMAX) / (2 * QMAX)) * 255);
        }
        seed[o + 3] = 255;
      }
    }
  }
  return { grid, seed };
}

/* ------------------------------------------------------------------ */
/* Layout: the stage is anchored to the bottom and centred.            */
/* ------------------------------------------------------------------ */
interface Fit {
  /** Stage px to screen px. */
  k: number;
  /** Horizontal spread of the apexes on very wide screens. */
  spread: number;
  /** Horizontal scale of each peak on very wide screens. */
  hs: number;
  /** 0 at the reference shape (3:2) and wider, 1 at square and narrower. */
  narrow: number;
}
function stageFit(w: number, h: number): Fit {
  const aspect = w / Math.max(1, h);
  if (aspect >= 1.5) {
    // The reference shape and wider: the stage fills the width, peaks spread on very wide screens.
    const k = Math.min(Math.max(w / STAGE_W, h / STAGE_H), (h / STAGE_H) * 1.06);
    const stretch = Math.max(1, w / k / STAGE_W);
    return { k, spread: stretch, hs: Math.min(stretch, 1.3), narrow: 0 };
  }
  // Narrower than the reference: the group scales up around its centre and the outer peaks run off the sides,
  // so the peaks keep about 44% of the frame (the reference has 38% at 3:2, 32% if a square simply fit the height).
  const a = Math.max(0, Math.min(1, (1.5 - aspect) / 0.5));
  const s = a * a * (3 - 2 * a);
  const tall = Math.max(0, Math.min(1, (1 - aspect) / 0.5));
  return { k: (h / STAGE_H) * (1 + 0.06 * s - 0.06 * tall), spread: 1, hs: 1, narrow: s };
}

/* ------------------------------------------------------------------ */
/* Motion                                                              */
/* ------------------------------------------------------------------ */
const TAU = Math.PI * 2;
interface Motion {
  sy: number;
  shear: number;
  pt: number;
  pa: number;
}
function motionAt(p: Peak, time: number, lift: number): Motion {
  const ph = (time / LOOP) % 1;
  const a = TAU * p.phase;
  const b = TAU * p.sway;
  const breath = 0.024 * (Math.sin(TAU * ph + a) - Math.sin(a)) + 0.008 * (Math.sin(2 * TAU * ph + 2 * b) - Math.sin(2 * b));
  const shear = 0.014 * (Math.sin(TAU * ph + b) - Math.sin(b));
  const height = STAGE_H - p.ay;
  // A soft light climbs the ridge once per loop, from the lower flank to the apex.
  const dur = 0.24;
  const since = ph - p.pulseAt - Math.floor(ph - p.pulseAt);
  const k = since / dur;
  let pt = 0;
  let pa = 0;
  if (k > 0 && k < 1) {
    const e = Math.sin(Math.PI * k);
    pa = e * e * p.pulseAmp;
    const s = k * k * (3 - 2 * k);
    pt = height * 0.78 * (1 - s) - 70 * s;
  }
  return { sy: 1 + breath + 0.055 * lift, shear, pt, pa };
}

/* ------------------------------------------------------------------ */
/* Shader                                                              */
/* ------------------------------------------------------------------ */
const VERT = `attribute vec2 p;void main(){gl_Position=vec4(p,0.0,1.0);}`;
const FRAG = `
precision highp float;
#define NF 12
#define ROWS 12.0
#define NQ 1024.0
#define QMAX 36.05551
#define GN 64.0
#define GX0 -1300.0
#define GW 2600.0
#define GY0 -700.0
#define GH 2050.0
uniform sampler2D uTab;
uniform sampler2D uGrid;
uniform sampler2D uSeed;
uniform vec4 uMap;
uniform float uDev;
uniform int uN;
uniform vec4 uA[NF];
uniform vec4 uB[NF];
uniform vec4 uC[NF];
uniform vec4 uD[NF];
uniform vec4 uE[NF];
uniform vec4 uCol[NF];
uniform vec4 uColB[NF];
uniform vec4 uColR[NF];
uniform vec3 uSheen;
uniform vec3 uBg;
uniform float uGain;
uniform float uFrame;
// Shared light model (fitted). Every colour comes from uCol, uSheen and uBg.
uniform vec4 uL0; // b0, unused, wR, wS
uniform vec4 uL1; // unused, kS, ash, wsh
uniform vec4 uL2; // wg1, wg2, r2, curve power
uniform vec4 uL3; // saturation, pulse width, pulse sheen, light passed through a front peak
uniform vec4 uL4; // depth over which a peak turns from its tip colour to its base colour
uniform vec4 uL5; // crossing reach, rim line width, rim line own colour, contact shadow width
uniform vec3 uRimL;

float decQ(vec4 c) { return (c.r * 65280.0 + c.g * 255.0) / 65535.0 * 4096.0 - 2048.0; }
vec2 lookQ(float row, float q) {
  float u = clamp((q + QMAX) / (2.0 * QMAX) * (NQ - 1.0), 0.0, NQ - 1.001);
  float i = floor(u);
  float f = u - i;
  float a = decQ(texture2D(uTab, vec2((i + 0.5) / NQ, row)));
  float b = decQ(texture2D(uTab, vec2((i + 1.5) / NQ, row)));
  return vec2(mix(a, b, f), (b - a) / (2.0 * QMAX / (NQ - 1.0)));
}
// Distance to one side of an outline, near it: Newton steps along x = ax + Q(q), y = ay + q*q from a seed, keeping the best.
float sideNewton(float row, vec2 p, float ax, float ay, float q, float sg, float s0) {
  float best = 1e9;
  q = sg > 0.0 ? max(q, 0.6 * s0) : min(q, -0.6 * s0);
  for (int it = 0; it < 3; it++) {
    vec2 o = lookQ(row, q);
    vec2 dd = p - vec2(ax + o.x, ay + q * q);
    best = min(best, length(dd));
    float c2 = o.y * o.y + 4.0 * q * q + 1e-6;
    float lim = 60.0 / sqrt(c2);
    q += clamp(dot(dd, vec2(o.y, 2.0 * q)) / c2, -lim, lim);
    q = sg > 0.0 ? max(q, 0.0) : min(q, 0.0);
  }
  return best;
}
float dec16(vec2 c) { return (c.x * 65280.0 + c.y * 255.0) / 65535.0 * 2048.0; }
vec2 gridAt(float j, vec2 ij) {
  vec4 c = texture2D(uGrid, vec2((ij.x + 0.5) / GN, (j * GN + ij.y + 0.5) / (GN * ROWS)));
  return vec2(dec16(c.rg), dec16(c.ba));
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 st = vec2(uMap.x + fc.x * uMap.y, uMap.z + fc.y * uMap.w);
  vec3 acc = vec3(0.0);
  float shadow = 1.0;
  float prox = 0.0;
  float aa = 0.5 / uDev;
  for (int j = 0; j < NF; j++) {
    if (j >= uN) break;
    vec4 A = uA[j]; // screen apex x, outline apex x, apex y, horizontal scale
    vec4 B = uB[j]; // vertical stretch, shear, left rim, right rim
    vec4 C = uC[j]; // soften depth, glow, sheen left, sheen right
    vec4 D = uD[j]; // pulse depth, pulse amount, depth gradient, left rim falloff
    vec4 E = uE[j]; // contact shadow, received shadow, tip shade, base shade
    float row = (float(j) + 0.5) / ROWS;
    float sy = B.x;
    vec2 p = vec2(A.y + (st.x - A.x - B.y * (1600.0 - st.y)) / A.w, 1600.0 - (1600.0 - st.y) / sy);
    float t = p.y - A.z;
    float s0 = sqrt(max(t, 0.0));
    float xl = A.y + lookQ(row, -s0).x;
    float xr = A.y + lookQ(row, s0).x;
    bool inside = t > 0.0 && p.x > xl && p.x < xr;
    vec2 rel = p - A.yz;
    vec2 g = clamp((rel - vec2(GX0, GY0)) / vec2(GW, GH) * (GN - 1.0), 0.0, GN - 1.001);
    vec2 gi = floor(g);
    vec2 gf = g - gi;
    float fj = float(j);
    vec2 far = mix(mix(gridAt(fj, gi), gridAt(fj, gi + vec2(1.0, 0.0)), gf.x), mix(gridAt(fj, gi + vec2(0.0, 1.0)), gridAt(fj, gi + vec2(1.0, 1.0)), gf.x), gf.y);
    vec2 ex2 = max(max(vec2(GX0, GY0) - rel, rel - vec2(GX0 + GW, GY0 + GH)), 0.0);
    far += length(ex2);
    float dL = far.x;
    float dR = far.y;
    if (min(far.x, far.y) < 110.0) {
      // Near the outline: Newton from the seeds of the four surrounding cells, keeping the closest.
      float nl = 1e9;
      float nr = 1e9;
      vec2 prev = vec2(-99.0);
      for (int c = 0; c < 4; c++) {
        vec2 o = vec2(mod(float(c), 2.0), floor(float(c) / 2.0));
        vec2 sq = texture2D(uSeed, vec2((gi.x + o.x + 0.5) / GN, (fj * GN + gi.y + o.y + 0.5) / (GN * ROWS))).rg * 2.0 * QMAX - QMAX;
        vec2 dq = abs(sq - prev);
        if (far.x < 110.0 && dq.x > 0.02) nl = min(nl, sideNewton(row, p, A.y, A.z, sq.x, -1.0, s0));
        if (far.y < 110.0 && dq.y > 0.02) nr = min(nr, sideNewton(row, p, A.y, A.z, sq.y, 1.0, s0));
        prev = sq;
      }
      if (far.x < 110.0) dL = mix(nl, far.x, smoothstep(70.0, 110.0, far.x));
      if (far.y < 110.0) dR = mix(nr, far.y, smoothstep(70.0, 110.0, far.y));
    }
    float scale = 0.5 * (A.w + sy);
    dL *= scale;
    dR *= scale;
    float dm = min(dL, dR);
    float d = inside ? -dm : dm;
    float wl = smoothstep(-6.0, 6.0, dR - dL);
    float sig0 = uColR[j].w + wl * uL1.y * max(t - C.x, 0.0);
    float sig = sqrt(sig0 * sig0 + aa * aa);
    float m = 1.0 / (1.0 + exp(clamp(1.7 * d / sig, -40.0, 40.0)));
    float dd = max(d, 0.0);
    // The edge of a peak darkens the light behind it just outside the edge (less, and wider, where the edge is soft)...
    acc *= 1.0 - E.x / sig0 * (1.0 - m) * exp(-dd / (uL5.w * sig0));
    // ...and, where it crosses the peaks before it, carries a bright line just inside its left edge.
    float line = uCol[j].w * prox * exp(-dL / uL5.y) * wl;
    float gdepth = exp(D.z * max(t, 0.0) / 1000.0);
    float rimL = B.z * exp(-dL * D.w / 1000.0);
    float body = uL0.x + B.w * exp(-dR / uL0.z);
    float sheen = C.z * exp(-dL / uL0.w) + C.w * exp(-dR / uL0.w);
    // ridge light: a soft band climbing both flanks
    float band = D.y * exp(-pow((t - D.x) / uL3.y, 2.0));
    float ridge = band * (exp(-dL / 34.0) + 0.6 * exp(-dR / 26.0));
    float u = smoothstep(0.0, uL4.x, max(t, 0.0));
    vec3 tip = uCol[j].rgb;
    vec3 col = mix(tip, uColB[j].rgb, u);
    // Per-peak shade: lean toward the peak's own hue, by a set amount at the tip and at the base.
    vec3 hat = tip / max(max(tip.r, tip.g), max(tip.b, 1e-6));
    vec3 tint = mix(1.0 - E.z + E.z * hat, (1.0 - E.w + E.w * hat) * uColB[j].w, u);
    vec3 light = col * (body + ridge * 1.6) + uColR[j].rgb * rimL + uSheen * (sheen + ridge * uL3.z) + (uRimL + tip * uL5.z) * line;
    acc += (m * gdepth * pow(max(shadow, 1e-6), E.y)) * light * tint;
    float glow = C.y * (exp(-dd / uL2.x) * (1.0 + band * 2.5) + uL2.z * exp(-dd / uL2.y) * (1.0 + band * 0.4)) * (1.0 - m);
    acc += glow * tip;
    shadow *= m * uL3.w + (1.0 - m) * (1.0 - uL1.z * exp(-dd / uL1.w));
    prox = max(prox, exp(-abs(d) / uL5.x));
  }
  vec3 x = pow(max(acc * uGain, 0.0), vec3(uL2.w));
  vec3 y = x / (x + 1.0);
  float l = dot(y, vec3(0.2126, 0.7152, 0.0722));
  y = clamp(mix(vec3(l), y, uL3.x), 0.0, 1.0);
  vec3 c = mix(12.92 * y, 1.055 * pow(y, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, y));
  float a = clamp(max(max(c.r, c.g), c.b), 0.0, 1.0);
  c = c + uBg * (1.0 - a);
  vec2 n = fc + fract(uFrame * 0.618) * 37.0;
  c += (hash(n) + hash(n + 17.31) - 1.0) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* No WebGL: the same light model on the CPU, at low resolution, once.  */
/* ------------------------------------------------------------------ */
function renderFallback(canvas: HTMLCanvasElement, w: number, h: number, peaks: Peak[], intensity: number, background: string, sheen: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rw = Math.max(2, Math.min(360, Math.round(w)));
  const rh = Math.max(2, Math.round((h * rw) / w));
  canvas.width = rw;
  canvas.height = rh;
  const img = ctx.createImageData(rw, rh);
  const rows = denseRows(peaks);
  const fit = stageFit(w, h);
  const k = (fit.k * rw) / w;
  const bg = parseColor(background, [0, 0, 0]);
  const sh = parseColor(sheen, [1, 0.6, 0.4]).map((v) => toLin(v) * LOOK.sheenGain);
  const rimLin = RIM_LIN.map((v) => v * LOOK.rimGain);
  const dq = (2 * QMAX) / (NQ - 1);
  const look = (tab: Float32Array, q: number) => {
    const u = Math.max(0, Math.min(NQ - 1.001, (q + QMAX) / dq));
    const i = Math.floor(u);
    const a = tab[i];
    const b = tab[i + 1];
    return [a + (b - a) * (u - i), (b - a) / dq];
  };
  const grids = buildGrids(rows);
  const gridAt = (j: number, gx: number, gy: number, side: number) => {
    const o = ((j * GN + gy) * GN + gx) * 4 + side * 2;
    return ((grids.grid[o] * 256 + grids.grid[o + 1]) / 65535) * 2048;
  };
  const sideDist = (j: number, tab: Float32Array, px: number, py: number, ax: number, ay: number, sg: number, s0: number) => {
    const rx = px - ax;
    const ry = py - ay;
    const gu = Math.max(0, Math.min(GN - 1.001, ((rx - GX0) / GW) * (GN - 1)));
    const gv = Math.max(0, Math.min(GN - 1.001, ((ry - GY0) / GH) * (GN - 1)));
    const i = Math.floor(gu);
    const jj = Math.floor(gv);
    const fu = gu - i;
    const fv = gv - jj;
    const s = sg > 0 ? 1 : 0;
    const top = gridAt(j, i, jj, s) * (1 - fu) + gridAt(j, i + 1, jj, s) * fu;
    const bot = gridAt(j, i, jj + 1, s) * (1 - fu) + gridAt(j, i + 1, jj + 1, s) * fu;
    const ex = Math.hypot(Math.max(GX0 - rx, rx - GX0 - GW, 0), Math.max(GY0 - ry, ry - GY0 - GH, 0));
    const far = top * (1 - fv) + bot * fv + ex;
    if (far >= 110) return far;
    let best = Infinity;
    for (let c = 0; c < 4; c++) {
      let q = (grids.seed[((j * GN + jj + (c >> 1)) * GN + i + (c & 1)) * 4 + s] / 255) * 2 * QMAX - QMAX;
      q = sg > 0 ? Math.max(q, 0.6 * s0) : Math.min(q, -0.6 * s0);
      for (let it = 0; it < 3; it++) {
        const [o, d] = look(tab, q);
        const dx = px - (ax + o);
        const dy = py - (ay + q * q);
        best = Math.min(best, Math.hypot(dx, dy));
        const c2 = d * d + 4 * q * q + 1e-6;
        const lim = 60 / Math.sqrt(c2);
        q += Math.max(-lim, Math.min(lim, (dx * d + dy * 2 * q) / c2));
        q = sg > 0 ? Math.max(q, 0) : Math.min(q, 0);
      }
    }
    const w = Math.max(0, Math.min(1, (far - 70) / 40));
    return best + (far - best) * w * w * (3 - 2 * w);
  };
  const L = LOOK;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const stx = STAGE_W / 2 + (x + 0.5 - rw / 2) / k;
      const sty = STAGE_H - (rh - y - 0.5) / k;
      let r = 0;
      let g = 0;
      let b = 0;
      let shadow = 1;
      let prox = 0;
      for (let j = 0; j < peaks.length; j++) {
        const pk = peaks[j];
        const tab = rows[j];
        const px = pk.ax + (stx - (STAGE_W / 2 + (pk.ax - STAGE_W / 2) * fit.spread)) / fit.hs;
        const py = sty;
        const t = py - pk.ay;
        const s0 = Math.sqrt(Math.max(t, 0));
        const xl = pk.ax + look(tab, -s0)[0];
        const xr = pk.ax + look(tab, s0)[0];
        const inside = t > 0 && px > xl && px < xr;
        const dL = sideDist(j, tab, px, py, pk.ax, pk.ay, -1, s0);
        const dR = sideDist(j, tab, px, py, pk.ax, pk.ay, 1, s0);
        const dm = Math.min(dL, dR);
        const d = inside ? -dm : dm;
        const e = Math.max(0, Math.min(1, (dR - dL + 6) / 12));
        const wl = e * e * (3 - 2 * e);
        const sig0 = pk.look[19] + wl * L.kS * Math.max(t - pk.look[2], 0);
        const sig = Math.sqrt(sig0 * sig0 + 0.25 / (k * k));
        const m = 1 / (1 + Math.exp(Math.max(-40, Math.min(40, (1.7 * d) / sig))));
        const dd = Math.max(d, 0);
        const cs = 1 - (pk.look[13] / sig0) * (1 - m) * Math.exp(-dd / (L.wcs * sig0));
        r *= cs;
        g *= cs;
        b *= cs;
        const line = pk.look[17] * prox * Math.exp(-dL / L.wrl) * wl;
        const gd = Math.exp((pk.look[11] * Math.max(t, 0)) / 1000);
        const rimL = pk.look[0] * Math.exp((-dL * pk.look[12]) / 1000);
        const body = L.b0 + pk.look[1] * Math.exp(-dR / L.wR);
        let u = Math.max(0, Math.min(1, Math.max(t, 0) / L.tB));
        u = u * u * (3 - 2 * u);
        const shn = pk.look[4] * Math.exp(-dL / L.wS) + pk.look[5] * Math.exp(-dR / L.wS);
        const f = m * gd * Math.pow(Math.max(shadow, 1e-6), pk.look[14]);
        const glow = pk.look[3] * (Math.exp(-dd / L.wg1) + L.r2 * Math.exp(-dd / L.wg2)) * (1 - m);
        const c = pk.color;
        const cb = pk.base;
        const cr = pk.rim;
        const top = Math.max(c[0], c[1], c[2], 1e-6);
        for (let ch = 0; ch < 3; ch++) {
          const hat = c[ch] / top;
          const tint = (1 - pk.look[15] + pk.look[15] * hat) * (1 - u) + (1 - pk.look[16] + pk.look[16] * hat) * pk.look[18] * u;
          const lightC = body * (c[ch] + (cb[ch] - c[ch]) * u) + rimL * cr[ch] + shn * sh[ch] + (rimLin[ch] + c[ch] * L.rlc) * line;
          const add = f * lightC * tint + glow * c[ch];
          if (ch === 0) r += add;
          else if (ch === 1) g += add;
          else b += add;
        }
        shadow *= m * L.tau + (1 - m) * (1 - L.ash * Math.exp(-dd / L.wsh));
        prox = Math.max(prox, Math.exp(-Math.abs(d) / L.wp));
      }
      const tone = (v: number) => {
        const p = Math.pow(Math.max(0, v * intensity), L.p);
        return p / (p + 1);
      };
      let tr = tone(r);
      let tg = tone(g);
      let tb = tone(b);
      const l = 0.2126 * tr + 0.7152 * tg + 0.0722 * tb;
      tr = l + (tr - l) * L.sat;
      tg = l + (tg - l) * L.sat;
      tb = l + (tb - l) * L.sat;
      const enc = (v: number) => {
        const c = Math.max(0, Math.min(1, v));
        return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      };
      const cr = enc(tr);
      const cg = enc(tg);
      const cb = enc(tb);
      const a = Math.min(1, Math.max(cr, cg, cb));
      const o = (y * rw + x) * 4;
      img.data[o] = Math.round(255 * Math.min(1, cr + bg[0] * (1 - a)));
      img.data[o + 1] = Math.round(255 * Math.min(1, cg + bg[1] * (1 - a)));
      img.data[o + 2] = Math.round(255 * Math.min(1, cb + bg[2] * (1 - a)));
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}


export function GlassPeaks({
  headline = DEFAULT_HEADLINE,
  headlineAs = "h1",
  children,
  colors = DEFAULT_COLORS,
  background = "#000000",
  sheen = DEFAULT_SHEEN,
  textColor = "#ffffff",
  font = DEFAULT_FONT,
  peaks = 6,
  seed = 0,
  speed = 1,
  intensity = 1,
  interactive = true,
  time,
  minHeight = 560,
  className,
  style,
}: GlassPeaksProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const fallbackRef = React.useRef<HTMLCanvasElement>(null);
  const [fallback, setFallback] = React.useState(false);
  const [box, setBox] = React.useState({ w: 0, h: 0 });

  const colorKey = colors.join("|");
  const peakSet = React.useMemo(() => {
    const list = (colors.length ? colors : DEFAULT_COLORS).map((c) => parseColor(c, [1, 1, 1]));
    return buildPeaks(peaks, Math.round(seed), list);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peaks, seed, colorKey]);

  const live = React.useRef({ speed, intensity, interactive, time, background, sheen, peakSet });
  live.current = { speed, intensity, interactive, time, background, sheen, peakSet };
  const api = React.useRef<{ draw: () => void; setPeaks: (p: Peak[]) => boolean } | null>(null);
  const uploaded = React.useRef<Peak[] | null>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const reduce = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const lifts = new Float32Array(MAXF);
    const targets = new Float32Array(MAXF);
    let clock = 0;
    let last = 0;
    let raf = 0;
    let visible = true;
    let frame = 0;
    let W = 1;
    let H = 1;
    let dpr = 1;
    let lost = false;
    // Frame-time governor: drops the backing resolution on slow GPUs, recovers when there is headroom.
    let quality = 1;
    let ema = 16;
    let slowFor = 0;
    let fastFor = 0;

    const gl = (canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: "high-performance" }) ||
      null) as WebGLRenderingContext | null;
    let prog: WebGLProgram | null = null;
    // Peaks per draw: as many as the GPU's uniform budget allows (8 vectors per peak, 16 kept for the rest).
    let nf = MAXF;
    const U: Record<string, WebGLUniformLocation | null> = {};
    const texs: (WebGLTexture | null)[] = [null, null, null];
    if (gl) {
      const budget = Number(gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)) || 64;
      nf = Math.max(1, Math.min(MAXF, Math.floor((budget - 16) / 8)));
      const sh = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.warn("GlassPeaks shader:", gl.getShaderInfoLog(s));
          return null;
        }
        return s;
      };
      const vs = sh(gl.VERTEX_SHADER, VERT);
      const fs = sh(gl.FRAGMENT_SHADER, FRAG.replace("#define NF 12", "#define NF " + nf));
      if (vs && fs) {
        prog = gl.createProgram()!;
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
      }
      if (prog) {
        gl.useProgram(prog);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, "p");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        for (const n of ["uTab", "uGrid", "uSeed", "uMap", "uDev", "uN", "uA", "uB", "uC", "uD", "uE", "uCol", "uColB", "uColR", "uSheen", "uBg", "uGain", "uFrame", "uL0", "uL1", "uL2", "uL3", "uL4", "uL5", "uRimL"]) {
          U[n] = gl.getUniformLocation(prog, n) || gl.getUniformLocation(prog, n + "[0]");
        }
        gl.uniform1i(U.uTab, 0);
        gl.uniform1i(U.uGrid, 1);
        gl.uniform1i(U.uSeed, 2);
      }
    }

    const upload = (unit: number, w: number, h: number, data: Uint8Array) => {
      if (!gl) return;
      gl.activeTexture(gl.TEXTURE0 + unit);
      if (!texs[unit]) {
        texs[unit] = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texs[unit]);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      } else {
        gl.bindTexture(gl.TEXTURE_2D, texs[unit]);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    };
    // Outline tables and distance grids for a peak set. False when this GPU cannot draw it.
    const setPeaks = (ps: Peak[]) => {
      if (!gl || !prog || lost || ps.length > nf) return false;
      const rows = denseRows(ps);
      const grids = buildGrids(rows);
      upload(0, NQ, MAXF, encodeTable(rows));
      upload(1, GN, GN * MAXF, grids.grid);
      upload(2, GN, GN * MAXF, grids.seed);
      uploaded.current = ps;
      return true;
    };
    if (!setPeaks(live.current.peakSet)) setFallback(true);

    const A = new Float32Array(MAXF * 4);
    const Bv = new Float32Array(MAXF * 4);
    const Cv = new Float32Array(MAXF * 4);
    const Dv = new Float32Array(MAXF * 4);
    const Ev = new Float32Array(MAXF * 4);
    const Col = new Float32Array(MAXF * 4);
    const ColB = new Float32Array(MAXF * 4);
    const ColR = new Float32Array(MAXF * 4);

    const fill = (t: number) => {
      const fit = stageFit(W, H);
      const ps = live.current.peakSet;
      for (let j = 0; j < ps.length; j++) {
        const pk = ps[j];
        const mo = motionAt(pk, t, lifts[j]);
        A.set([STAGE_W / 2 + (pk.ax - STAGE_W / 2) * fit.spread, pk.ax, pk.ay, fit.hs], j * 4);
        Bv.set([mo.sy, mo.shear, pk.look[0], pk.look[1]], j * 4);
        Cv.set([pk.look[2], pk.look[3], pk.look[4], pk.look[5]], j * 4);
        Dv.set([mo.pt, mo.pa, pk.look[11], pk.look[12]], j * 4);
        Ev.set([pk.look[13], pk.look[14], pk.look[15], pk.look[16]], j * 4);
        Col.set([pk.color[0], pk.color[1], pk.color[2], pk.look[17]], j * 4);
        ColB.set([pk.base[0], pk.base[1], pk.base[2], pk.look[18]], j * 4);
        ColR.set([pk.rim[0], pk.rim[1], pk.rim[2], pk.look[19]], j * 4);
      }
      return fit;
    };

    const draw = () => {
      const L = live.current;
      const t = L.time !== undefined ? L.time : clock;
      frame++;
      if (!prog || !gl || lost || uploaded.current !== L.peakSet) return;
      const fit = fill(t);
      const k = fit.k;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform4f(U.uMap, STAGE_W / 2 - W / (2 * k), 1 / (dpr * k), STAGE_H, -1 / (dpr * k));
      gl.uniform1f(U.uDev, dpr * k);
      gl.uniform1i(U.uN, L.peakSet.length);
      gl.uniform4fv(U.uA, A.subarray(0, nf * 4));
      gl.uniform4fv(U.uB, Bv.subarray(0, nf * 4));
      gl.uniform4fv(U.uC, Cv.subarray(0, nf * 4));
      gl.uniform4fv(U.uD, Dv.subarray(0, nf * 4));
      gl.uniform4fv(U.uE, Ev.subarray(0, nf * 4));
      gl.uniform4fv(U.uCol, Col.subarray(0, nf * 4));
      gl.uniform4fv(U.uColB, ColB.subarray(0, nf * 4));
      gl.uniform4fv(U.uColR, ColR.subarray(0, nf * 4));
      gl.uniform3fv(U.uSheen, parseColor(L.sheen, [1, 0.6, 0.4]).map((v) => toLin(v) * LOOK.sheenGain));
      gl.uniform3fv(U.uBg, parseColor(L.background, [0, 0, 0]));
      gl.uniform1f(U.uGain, Math.max(0, L.intensity));
      gl.uniform1f(U.uFrame, frame % 997);
      gl.uniform4f(U.uL0, LOOK.b0, 0, LOOK.wR, LOOK.wS);
      gl.uniform4f(U.uL1, 0, LOOK.kS, LOOK.ash, LOOK.wsh);
      gl.uniform4f(U.uL2, LOOK.wg1, LOOK.wg2, LOOK.r2, LOOK.p);
      gl.uniform4f(U.uL3, LOOK.sat, LOOK.pulseW, LOOK.pulseSheen, LOOK.tau);
      gl.uniform4f(U.uL4, LOOK.tB, 0, 0, 0);
      gl.uniform4f(U.uL5, LOOK.wp, LOOK.wrl, LOOK.rlc, LOOK.wcs);
      gl.uniform3fv(U.uRimL, RIM_LIN.map((v) => v * LOOK.rimGain));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    api.current = { draw, setPeaks };

    const resize = () => {
      const r = root.getBoundingClientRect();
      W = Math.max(1, r.width);
      H = Math.max(1, r.height);
      dpr = Math.min(2, window.devicePixelRatio || 1) * quality;
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      setBox((b) => (Math.abs(b.w - W) < 0.5 && Math.abs(b.h - H) < 0.5 ? b : { w: W, h: H }));
      draw();
    };

    const loop = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (dt > 0) {
        ema += (dt * 1000 - ema) * 0.08;
        slowFor = ema > 24 ? slowFor + dt : 0;
        fastFor = ema < 15 ? fastFor + dt : 0;
        if (slowFor > 1 && quality > 0.5) {
          quality = Math.max(0.5, quality * 0.8);
          slowFor = 0;
          resize();
        } else if (fastFor > 4 && quality < 1) {
          quality = Math.min(1, quality * 1.15);
          fastFor = 0;
          resize();
        }
      }
      const L = live.current;
      const still = reduce ? reduce.matches : false;
      if (!still) clock = (clock + dt * Math.max(0, L.speed)) % LOOP;
      let moving = false;
      const ease = 1 - Math.exp(-dt / 0.35);
      for (let j = 0; j < MAXF; j++) {
        const goal = L.interactive && !still ? targets[j] : 0;
        lifts[j] += (goal - lifts[j]) * ease;
        if (Math.abs(goal - lifts[j]) > 0.002) moving = true;
      }
      draw();
      if (visible && !lost && (moving || (!still && L.speed > 0 && L.time === undefined))) raf = requestAnimationFrame(loop);
      else last = 0;
    };
    const kick = () => {
      if (!raf && visible && !lost) raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      if (!live.current.interactive) return;
      const r = root.getBoundingClientRect();
      const fit = stageFit(r.width, r.height);
      const sx = STAGE_W / 2 + (e.clientX - r.left - r.width / 2) / fit.k;
      const sy = STAGE_H - (r.bottom - e.clientY) / fit.k;
      const ps = live.current.peakSet;
      for (let j = 0; j < MAXF; j++) {
        const pk = ps[j];
        if (!pk) {
          targets[j] = 0;
          continue;
        }
        const px = STAGE_W / 2 + (pk.ax - STAGE_W / 2) * fit.spread;
        const near = Math.exp(-Math.pow((sx - px) / (330 * fit.hs), 2));
        const below = sy > pk.ay - 260 ? 1 : Math.exp(-Math.pow((pk.ay - 260 - sy) / 500, 2));
        targets[j] = near * below;
      }
      kick();
    };
    const onLeave = () => {
      targets.fill(0);
      kick();
    };
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      setFallback(true);
    };

    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    ro?.observe(root);
    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver((es) => {
            visible = es.some((e) => e.isIntersecting) && !document.hidden;
            if (visible) kick();
          })
        : null;
    io?.observe(root);
    const onVis = () => {
      visible = !document.hidden;
      if (visible) kick();
    };
    document.addEventListener("visibilitychange", onVis);
    const onMotion = () => kick();
    reduce?.addEventListener?.("change", onMotion);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("webglcontextlost", onLost);
    resize();
    kick();
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      reduce?.removeEventListener?.("change", onMotion);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      api.current = null;
      uploaded.current = null;
      if (gl && !lost) {
        texs.forEach((t) => t && gl.deleteTexture(t));
        if (prog) gl.deleteProgram(prog);
      }
    };
  }, []);

  React.useEffect(() => {
    const a = api.current;
    if (!a || uploaded.current === peakSet) return;
    setFallback(!a.setPeaks(peakSet));
    a.draw();
  }, [peakSet]);

  React.useEffect(() => {
    api.current?.draw();
  }, [time, background, intensity, sheen]);

  // Headline size and place. At the reference shape and wider it sits exactly where the reference has it.
  // Narrower, it grows with the peaks (within a width cap and a readable floor) and settles between the top and the tallest tip.
  const layout = React.useMemo(() => {
    const { w, h } = box;
    if (!w) return null;
    const fit = stageFit(w, h);
    const wide = Math.min(w * 0.0573, h * 0.086, 96);
    const tight = Math.min(fit.k * 137.5, w * 0.115, 96);
    const font = Math.max(Math.min(28, w * 0.09), wide * (1 - fit.narrow) + tight * fit.narrow);
    let tip = h;
    for (const pk of peakSet) {
      const sx = w / 2 + (pk.ax - STAGE_W / 2) * fit.spread * fit.k;
      if (sx >= 0 && sx <= w) tip = Math.min(tip, h - (STAGE_H - pk.ay) * fit.k);
    }
    if (tip >= h) tip = h * 0.45;
    return { font, tip, narrow: fit.narrow };
  }, [box, peakSet]);
  const fontNow = layout ? layout.font : 64;
  const hasHead = headline.some((l) => l.length > 0) || !!children;
  const headRef = React.useRef<HTMLDivElement>(null);
  const [headH, setHeadH] = React.useState(0);
  React.useEffect(() => {
    const el = headRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setHeadH(el.offsetHeight));
    ro.observe(el);
    setHeadH(el.offsetHeight);
    return () => ro.disconnect();
  }, [hasHead]);

  // CPU fallback: the same model at low resolution, drawn once into its own 2D canvas.
  React.useEffect(() => {
    if (!fallback) return;
    const canvas = fallbackRef.current;
    if (!canvas || !box.w) return;
    renderFallback(canvas, box.w, box.h, peakSet, intensity, background, sheen);
  }, [fallback, box, peakSet, intensity, background, sheen]);

  const lines = headline.filter((l) => l.length > 0);
  const Tag = headlineAs;
  let headTop: number | string = "12%";
  if (layout && box.h) {
    const wideTop = box.h * 0.1688 - fontNow * HEAD_TOP;
    const block = headH || lines.length * fontNow * 1.1;
    // The reference leaves 1.65 parts of air above the headline for each part between it and the tallest tip.
    const balanced = (layout.tip - block) * (1.65 / 2.65);
    headTop = Math.max(16, wideTop * (1 - layout.narrow) + balanced * layout.narrow);
  }
  const layer: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" };
  return (
    <div
      ref={rootRef}
      className={className}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight,
        overflow: "hidden",
        background,
        isolation: "isolate",
        ...style,
      }}
    >
      <canvas ref={canvasRef} aria-hidden="true" style={layer} />
      {fallback && <canvas ref={fallbackRef} aria-hidden="true" style={layer} />}
      {(lines.length > 0 || children) && (
        <div
          style={{
            position: "relative",
            zIndex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            paddingTop: headTop,
            paddingLeft: 16,
            paddingRight: 16,
            textAlign: "center",
          }}
        >
          <div ref={headRef} style={{ display: "flex", flexDirection: "column", alignItems: "center", maxWidth: "100%" }}>
          {lines.length > 0 && (
            <Tag
              style={{
                margin: 0,
                color: textColor,
                fontFamily: font,
                fontWeight: 500,
                fontSize: fontNow,
                lineHeight: 1.1,
                letterSpacing: 0,
                maxWidth: "100%",
                overflowWrap: "break-word",
                textWrap: "balance",
              } as React.CSSProperties}
            >
              {lines.map((l, i) => (
                <span key={i} style={{ display: "block" }}>
                  {l}
                </span>
              ))}
            </Tag>
          )}
          {children && <div style={{ marginTop: fontNow * 0.45 }}>{children}</div>}
          </div>
        </div>
      )}
    </div>
  );
}

export default GlassPeaks;


demo.tsx
"use client";

import * as React from "react";
import { GlassPeaks } from "@/components/ui/glass-peaks";

/** The hero as designed: six glowing peaks on black under a two-line headline. Move the pointer along the peaks. */
export default function GlassPeaksDemo() {
  return (
    <main className="relative h-screen min-h-[340px] w-full overflow-hidden" style={{ backgroundColor: "#000000" }}>
      <GlassPeaks minHeight={0} style={{ width: "100%", height: "100%" }} />
    </main>
  );
}
