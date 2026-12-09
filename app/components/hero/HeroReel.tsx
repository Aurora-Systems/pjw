"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Background reel for the home hero: short clips of African workers on different jobs, cross-fading
 * every few seconds. Free stock footage from Pexels (Pexels License: free for commercial use, no
 * attribution required), streamed from Pexels' video CDN.
 *
 * It IS the hero background: the first clip starts loading straight away and plays as soon as it
 * can. Kind to data: only the playing clip and its neighbours have a source, phones get the 540p
 * files, and Data Saver or reduced motion shows a still frame of the first clip instead. The next
 * clip only starts downloading once the current one can play, and the previous one is only kept
 * after the reel has moved on, so on first load the opening clip has the connection to itself.
 */
const V = "https://videos.pexels.com/video-files";
const CLIPS: { hd: string; sd: string }[] = [
  { hd: "6196271/6196271-hd_1280_720_25fps", sd: "6196271/6196271-sd_960_540_25fps" }, // window cleaning
  { hd: "39334654/16738686_1280_720_24fps", sd: "39334654/16738685_960_540_24fps" }, // builders laying a wall
  { hd: "7424088/7424088-hd_1280_720_30fps", sd: "7424088/7424088-sd_960_540_30fps" }, // barber
  { hd: "7362627/7362627-hd_1280_720_24fps", sd: "7362627/7362627-sd_960_540_24fps" }, // delivery driver
  { hd: "37409116/15843748_1280_720_30fps", sd: "37409116/15843747_960_540_30fps" }, // tailor
  { hd: "6508746/6508746-hd_1280_720_24fps", sd: "6508746/6508746-sd_960_540_24fps" }, // gardener
  { hd: "14514489/14514489-hd_1280_720_25fps", sd: "14514489/14514489-sd_960_540_25fps" }, // mechanic
  { hd: "8293017/8293017-hd_1280_720_30fps", sd: "8293017/8293017-sd_960_540_30fps" }, // repairs in a kitchen
];
const SHOT_SECONDS = 5;

export default function HeroReel() {
  const [on, setOn] = useState(false);
  const [still, setStill] = useState(false);
  const [small, setSmall] = useState(false);
  const [i, setI] = useState(0);
  const [ready, setReady] = useState<Record<number, boolean>>({});
  const [moved, setMoved] = useState(false); // has the reel advanced at least once?
  const refs = useRef<(HTMLVideoElement | null)[]>([]);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    /* eslint-disable react-hooks/set-state-in-effect -- reads the device once, on mount */
    setSmall(window.matchMedia("(max-width: 767px)").matches);
    if (reduce || saveData) setStill(true);
    else setOn(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  // play the current clip from the start; move on after a few seconds or when it ends
  useEffect(() => {
    if (!on) return;
    const v = refs.current[i];
    if (!v) return;
    v.currentTime = 0;
    v.play().catch(() => {});
    const next = () => {
      setMoved(true);
      setI((n) => (n + 1) % CLIPS.length);
    };
    const t = setTimeout(next, SHOT_SECONDS * 1000);
    v.addEventListener("ended", next);
    return () => {
      clearTimeout(t);
      v.removeEventListener("ended", next);
    };
  }, [on, i]);

  if (still) {
    // A single frame of the first clip, no playback.
    return (
      <video
        src={`${V}/${CLIPS[0].sd}.mp4#t=1`}
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover"
      />
    );
  }
  if (!on) return null;
  const nextI = (i + 1) % CLIPS.length;
  const prevI = (i + CLIPS.length - 1) % CLIPS.length; // kept loaded so it can fade out

  return (
    <div className="absolute inset-0" aria-hidden="true">
      {CLIPS.map((c, n) => {
        const live = n === i || (n === nextI && ready[i]) || (n === prevI && moved);
        return (
          <video
            key={c.hd}
            ref={(el) => {
              refs.current[n] = el;
            }}
            src={live ? `${V}/${small ? c.sd : c.hd}.mp4` : undefined}
            muted
            playsInline
            preload={live ? "auto" : "none"}
            onCanPlay={() => setReady((r) => (r[n] ? r : { ...r, [n]: true }))}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-1000"
            style={{ opacity: n === i && ready[n] ? 1 : 0 }}
          />
        );
      })}
    </div>
  );
}
