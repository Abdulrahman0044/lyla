import { forwardRef } from "react";

const LylaArtwork = forwardRef<SVGSVGElement>(function LylaArtwork(_props, ref) {
  return (
    <svg
      className="scene"
      ref={ref}
      viewBox="0 0 600 560"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Lyla smiling and tapping her tablet"
    >
      <defs>
        <radialGradient id="glow">
          <stop offset="0" stopColor="#ffd9a0" stopOpacity=".85" />
          <stop offset="1" stopColor="#ffd9a0" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c46941" />
          <stop offset="1" stopColor="#85381f" />
        </linearGradient>
        <pattern id="kente" width="26" height="22" patternUnits="userSpaceOnUse">
          <rect width="13" height="11" fill="#e8b32a" />
          <rect x="13" width="13" height="11" fill="#2f8f4e" />
          <rect y="11" width="13" height="11" fill="#c1392b" />
          <rect x="13" y="11" width="13" height="11" fill="#1b1b1b" />
        </pattern>
      </defs>
      <rect x="-600" width="1800" height="560" fill="url(#wall)" />
      <rect x="-600" width="1800" height="64" fill="#5b3a22" />
      <path d="M-600 40H1200M-600 64H1200" stroke="#7a5233" strokeWidth="3" />
      <rect x="12" y="150" width="62" height="260" fill="#ffe2b8" opacity=".22" />
      <g stroke="#5b3a22" strokeWidth="3">
        <path d="M90 64V92M520 64V112M185 64V74" />
      </g>
      <circle cx="90" cy="118" r="78" fill="url(#glow)" />
      <circle cx="520" cy="138" r="78" fill="url(#glow)" />
      <circle cx="185" cy="92" r="48" fill="url(#glow)" />
      <ellipse cx="90" cy="118" rx="30" ry="38" fill="#d8a565" />
      <ellipse cx="520" cy="138" rx="30" ry="38" fill="#d8a565" />
      <ellipse cx="185" cy="92" rx="20" ry="26" fill="#d8a565" />
      <g stroke="#a8742f" strokeWidth="2" fill="none">
        <path d="M64 104q26 10 52 0M62 124q28 10 56 0M494 124q26 10 52 0M492 144q28 10 56 0" />
      </g>
      <g fill="#3b2314">
        <ellipse cx="500" cy="262" rx="20" ry="34" />
        <ellipse cx="108" cy="270" rx="18" ry="30" />
      </g>
      <g fill="#e8b27a">
        <ellipse cx="493" cy="254" rx="3" ry="6" />
        <ellipse cx="507" cy="254" rx="3" ry="6" />
        <ellipse cx="102" cy="262" rx="3" ry="5" />
        <ellipse cx="114" cy="262" rx="3" ry="5" />
      </g>
      <rect x="-600" y="470" width="1800" height="90" fill="#4a2d1b" />
      <rect x="0" y="440" width="150" height="14" fill="#7a5233" />
      <rect x="470" y="436" width="130" height="14" fill="#7a5233" />
      <g fill="#f3eadb">
        <ellipse cx="40" cy="436" rx="22" ry="5" />
        <ellipse cx="108" cy="436" rx="22" ry="5" />
        <ellipse cx="520" cy="432" rx="22" ry="5" />
        <ellipse cx="572" cy="432" rx="18" ry="5" />
      </g>
      <path
        d="M20 470C10 430 30 396 52 380 44 410 60 440 70 470ZM58 470C58 420 90 392 118 386 100 420 96 446 100 470Z"
        fill="#3f6b3a"
      />

      <g className="breathe">
        <rect x="278" y="330" width="44" height="86" rx="18" fill="#7c4b30" />
        <path d="M120 560C120 440 180 396 300 396 420 396 480 440 480 560Z" fill="#1e1b19" />
        <path d="M262 396 300 440 338 396 330 392 300 418 270 392Z" fill="#33302c" />
        <path d="M238 404 362 404 392 560 208 560Z" fill="#d9c8ac" />
        <path d="M246 402C260 432 340 432 354 402" stroke="#bfa985" fill="none" strokeWidth="4" />
        <rect x="219" y="505" width="162" height="22" fill="url(#kente)" />
        <rect x="325" y="440" width="42" height="14" rx="2" fill="#b98a52" />
        <path d="M331 447h30" stroke="#6b4a24" strokeWidth="2" />
        <path d="M122 520C124 460 160 420 205 410L215 450C190 470 188 520 192 560L120 560Z" fill="#1e1b19" />
        <path d="M395 410C440 410 478 440 480 520L452 540C448 480 430 450 392 440Z" fill="#1e1b19" />

        <g transform="translate(392 470) rotate(-14)">
          <rect x="-64" y="-45" width="128" height="90" rx="9" fill="#46464c" />
          <rect x="-57" y="-38" width="114" height="76" rx="4" fill="#1b2a3a" />
          <rect x="-50" y="-32" width="100" height="12" rx="3" fill="#d2693f" />
          <g className="row" fill="#cfd8e3" opacity=".85">
            <rect x="-50" y="-14" width="70" height="7" rx="3" />
            <rect x="-50" y="0" width="90" height="7" rx="3" />
            <rect x="-50" y="14" width="54" height="7" rx="3" />
          </g>
          <circle className="rip" cx="-13" cy="1" r="12" fill="none" stroke="#fff" strokeWidth="3" />
        </g>
        <g fill="#96623f">
          <ellipse cx="458" cy="506" rx="19" ry="13" transform="rotate(-20 458 506)" />
          <ellipse cx="440" cy="492" rx="14" ry="6" transform="rotate(-35 440 492)" />
        </g>

        <g className="tap">
          <path d="M205 575 285 528" stroke="#1e1b19" strokeWidth="50" strokeLinecap="round" />
          <path d="M285 528 346 494" stroke="#96623f" strokeWidth="28" strokeLinecap="round" />
          <ellipse cx="354" cy="490" rx="17" ry="13" transform="rotate(-25 354 490)" fill="#96623f" />
          <path d="M362 486 380 474" stroke="#96623f" strokeWidth="8" strokeLinecap="round" />
        </g>

        <g className="head" id="head">
          <ellipse cx="300" cy="106" rx="40" ry="24" fill="#1c1410" />
          <ellipse cx="226" cy="262" rx="10" ry="17" fill="#8a5638" />
          <ellipse cx="374" cy="262" rx="10" ry="17" fill="#8a5638" />
          <path d="M224 240C224 170 262 150 300 150 338 150 376 170 376 240 376 305 340 345 300 345 260 345 224 305 224 240Z" fill="#96623f" />
          <path d="M222 238C212 150 258 118 300 118 342 118 388 150 378 238 372 198 350 172 300 168 250 172 228 198 222 238Z" fill="#1c1410" />
          <g stroke="#3a2a1e" strokeWidth="5" strokeDasharray="7 3" fill="none" strokeLinecap="round">
            <path d="M236 192C246 152 270 130 300 126M262 178C272 150 286 136 300 130M338 178C328 150 314 136 300 130M364 192C354 152 330 130 300 126" />
          </g>
          <g stroke="#1c1410" strokeWidth="5" fill="none" strokeLinecap="round">
            <path d="M250 224Q268 213 286 221M314 221Q332 213 350 224" />
          </g>
          <g className="eye">
            <ellipse cx="268" cy="245" rx="11" ry="8" fill="#fff" />
            <circle cx="270" cy="245" r="6" fill="#2a1a12" />
            <circle cx="272" cy="243" r="2" fill="#fff" />
          </g>
          <g className="eye">
            <ellipse cx="332" cy="245" rx="11" ry="8" fill="#fff" />
            <circle cx="334" cy="245" r="6" fill="#2a1a12" />
            <circle cx="336" cy="243" r="2" fill="#fff" />
          </g>
          <path d="M256 255Q268 262 280 255M320 255Q332 262 344 255" stroke="#6e4128" strokeWidth="3" fill="none" strokeLinecap="round" />
          <path d="M296 262Q290 284 298 288Q304 291 312 286" stroke="#6e4128" strokeWidth="3" fill="none" strokeLinecap="round" />
          <g fill="#b9774f" opacity=".5">
            <ellipse cx="248" cy="290" rx="17" ry="10" />
            <ellipse cx="352" cy="290" rx="17" ry="10" />
          </g>
          <path id="smile" d="M266 306Q300 342 334 306" stroke="#6b2525" strokeWidth="5" fill="none" strokeLinecap="round" />
          <g id="mouthOpen">
            <path d="M270 305Q300 313 330 305Q322 340 300 342 278 340 270 305Z" fill="#4a1515" />
            <path d="M277 306Q300 313 323 306L321 315Q300 322 279 315Z" fill="#fff" />
            <ellipse cx="300" cy="334" rx="11" ry="5" fill="#c4545a" />
          </g>
          <path d="M261 300q-4 5 0 10M339 300q4 5 0 10" stroke="#6e4128" strokeWidth="3" fill="none" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
});

export default LylaArtwork;
