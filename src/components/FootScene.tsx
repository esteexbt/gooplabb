/* eslint-disable @next/next/no-img-element -- layered artwork; next/image adds nothing here */
import { LockupShapes } from "./Lockup";

/*
 * The footer's landscape, in black and white: sky and soft clouds, the Gooplabb logo
 * standing in the field, and rolling grass hills in front of it. The sky and the hills
 * are two images (one pair per theme); the logo sits between them as crisp vector shapes.
 * The layers are cut from ST's photos by scripts/footer-scene.py.
 */
export function FootScene() {
  return (
    <div className="foot-scene" aria-hidden="true">
      <img className="fs-img fs-dark" src="/footer/sky-dark.webp" alt="" loading="lazy" decoding="async" />
      <img className="fs-img fs-light" src="/footer/sky-light.webp" alt="" loading="lazy" decoding="async" />
      <svg className="fs-logo" viewBox="0 0 2576 1397" preserveAspectRatio="xMidYMax slice">
        <g transform="translate(188.0 575.0) scale(1.37274)">
          <LockupShapes fill="#ffffff" />
        </g>
      </svg>
      <img className="fs-img fs-dark" src="/footer/hills-dark.webp" alt="" loading="lazy" decoding="async" />
      <img className="fs-img fs-light" src="/footer/hills-light.webp" alt="" loading="lazy" decoding="async" />
    </div>
  );
}
