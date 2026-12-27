/**
 * Interactive PS5 DualSense controller visual.
 *
 * Lights up sticks, analog triggers, bumpers, D-pad, and face buttons in real
 * time from Web Gamepad API state, and also supports mouse/touch testing when
 * virtual mode is active.
 */
import { useRef } from "react";
import { BTN, type ControllerState, gamepadRelay } from "../gamepad/dualsense";

export function DualSensePad({
  state,
  connected,
  interactive = false,
  compact = false,
}: {
  state: ControllerState;
  connected: boolean;
  interactive?: boolean;
  compact?: boolean;
}) {
  const dragRef = useRef<"left" | "right" | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const on = (bit: number) => (state.buttons & bit) !== 0;
  const activeFill = (pressed: boolean) => (pressed ? "#2569c2" : "#ffffff");
  const activeStroke = (pressed: boolean) => (pressed ? "#1d4f94" : "#c9ccd2");
  const activeInk = (pressed: boolean) => (pressed ? "#ffffff" : "#4a4d53");

  function stickFromEvent(e: React.PointerEvent, side: "left" | "right") {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * 440;
    const vy = ((e.clientY - rect.top) / rect.height) * 260;
    const cx = side === "left" ? 156 : 284;
    const cy = 158;
    const maxR = 24;
    const dx = Math.max(-1, Math.min(1, (vx - cx) / maxR));
    const dy = Math.max(-1, Math.min(1, (vy - cy) / maxR));
    if (side === "left") gamepadRelay.setVirtualInput({ lx: Math.round(dx * 100), ly: Math.round(-dy * 100) });
    else gamepadRelay.setVirtualInput({ rx: Math.round(dx * 100), ry: Math.round(-dy * 100) });
  }

  function releaseStick(side: "left" | "right") {
    dragRef.current = null;
    if (side === "left") gamepadRelay.setVirtualInput({ lx: 0, ly: 0 });
    else gamepadRelay.setVirtualInput({ rx: 0, ry: 0 });
  }

  const bindBtn = (bit: number) => interactive ? {
    style: { cursor: "pointer" },
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); gamepadRelay.toggleVirtualButton(bit, true); },
    onPointerUp: () => gamepadRelay.toggleVirtualButton(bit, false),
    onPointerLeave: () => { if (on(bit)) gamepadRelay.toggleVirtualButton(bit, false); },
  } : {};

  const bindTrigger = (which: "l2" | "r2", bit: number) => interactive ? {
    style: { cursor: "pointer" },
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      gamepadRelay.setVirtualInput({ [which]: 100, buttons: state.buttons | bit });
    },
    onPointerUp: () => gamepadRelay.setVirtualInput({ [which]: 0, buttons: state.buttons & ~bit }),
    onPointerLeave: () => {
      if (state[which] > 0) gamepadRelay.setVirtualInput({ [which]: 0, buttons: state.buttons & ~bit });
    },
  } : {};

  const lxPx = (state.lx / 100) * 14;
  const lyPx = (-state.ly / 100) * 14;
  const rxPx = (state.rx / 100) * 14;
  const ryPx = (-state.ry / 100) * 14;
  const lightbarColor = connected ? "#2569c2" : interactive ? "#12866f" : "#c9ccd2";

  return (
    <svg
      ref={svgRef}
      className={"dualsense-svg" + (compact ? " compact" : "")}
      viewBox="0 0 440 260"
      role="img"
      aria-label={connected ? "PS5 DualSense controller live state" : "PS5 DualSense controller diagram"}
      onPointerMove={e => { if (dragRef.current) stickFromEvent(e, dragRef.current); }}
      onPointerUp={() => { if (dragRef.current) releaseStick(dragRef.current); }}
      onPointerCancel={() => { if (dragRef.current) releaseStick(dragRef.current); }}
    >
      {/* L2 / R2 analog triggers */}
      <g {...bindTrigger("l2", BTN.L2)}>
        <rect x="78" y="16" width="54" height="20" rx="6" fill="#f4f5f7" stroke={activeStroke(state.l2 > 5)} strokeWidth="1.4" />
        <rect x="78" y="16" width={(54 * state.l2) / 100} height="20" rx="6" fill="#2569c2" opacity="0.85" />
        <text x="105" y="30" textAnchor="middle" fontSize="10" fontWeight="600" fill={state.l2 > 45 ? "#fff" : "#4a4d53"}>L2 {state.l2}%</text>
      </g>
      <g {...bindTrigger("r2", BTN.R2)}>
        <rect x="308" y="16" width="54" height="20" rx="6" fill="#f4f5f7" stroke={activeStroke(state.r2 > 5)} strokeWidth="1.4" />
        <rect x="308" y="16" width={(54 * state.r2) / 100} height="20" rx="6" fill="#2569c2" opacity="0.85" />
        <text x="335" y="30" textAnchor="middle" fontSize="10" fontWeight="600" fill={state.r2 > 45 ? "#fff" : "#4a4d53"}>R2 {state.r2}%</text>
      </g>

      {/* L1 / R1 bumpers */}
      <g {...bindBtn(BTN.L1)}>
        <rect x="72" y="42" width="66" height="16" rx="8" fill={activeFill(on(BTN.L1))} stroke={activeStroke(on(BTN.L1))} strokeWidth="1.5" />
        <text x="105" y="54" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={activeInk(on(BTN.L1))}>L1</text>
      </g>
      <g {...bindBtn(BTN.R1)}>
        <rect x="302" y="42" width="66" height="16" rx="8" fill={activeFill(on(BTN.R1))} stroke={activeStroke(on(BTN.R1))} strokeWidth="1.5" />
        <text x="335" y="54" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={activeInk(on(BTN.R1))}>R1</text>
      </g>

      {/* Main DualSense body silhouette */}
      <path
        d="M116 62 C82 62 60 80 50 112 L34 190 C28 218 46 242 70 238 C86 235 98 214 114 196 C125 184 142 184 166 184 L274 184 C298 184 315 184 326 196 C342 214 354 235 370 238 C394 242 412 218 406 190 L390 112 C380 80 358 62 324 62 Z"
        fill="#ffffff"
        stroke="#c9ccd2"
        strokeWidth="1.8"
      />
      {/* Dark lower inner DualSense accent */}
      <path
        d="M132 142 C142 134 156 132 172 132 L268 132 C284 132 298 134 308 142 L318 184 L122 184 Z"
        fill="#f4f5f7"
        stroke="#e6e6e9"
        strokeWidth="1.2"
      />

      {/* Touchpad + DualSense LED lightbar */}
      <path
        d="M162 66 L278 66 L270 118 C269 122 266 124 262 124 L178 124 C174 124 171 122 170 118 Z"
        fill="#fafafb"
        stroke="#dcdde1"
        strokeWidth="1.4"
      />
      <path d="M165 72 L172 117" stroke={lightbarColor} strokeWidth="2.8" strokeLinecap="round" />
      <path d="M275 72 L268 117" stroke={lightbarColor} strokeWidth="2.8" strokeLinecap="round" />
      <text x="220" y="99" textAnchor="middle" fontSize="10" fontWeight="600" fill="#6e727a">
        {connected ? "DUALSENSE" : interactive ? "VIRTUAL PAD" : "TOUCHPAD"}
      </text>

      {/* Create (Share) & Options — highlight Create + PS with pairing callouts when waiting */}
      <g {...bindBtn(BTN.CREATE)}>
        {!connected && !interactive && !compact && (
          <circle cx="146" cy="82" r="14" fill="#eaf1fb" stroke="#2569c2" strokeWidth="1.5" strokeDasharray="3 2.5" />
        )}
        <rect
          x="142"
          y="74"
          width="8"
          height="16"
          rx="4"
          fill={!connected && !interactive ? "#2569c2" : activeFill(on(BTN.CREATE))}
          stroke={!connected && !interactive ? "#1d4f94" : activeStroke(on(BTN.CREATE))}
          strokeWidth="1.3"
        />
        {!connected && !interactive && !compact && (
          <>
            <path d="M146 68 L146 28 L164 28" fill="none" stroke="#2569c2" strokeWidth="1.3" />
            <text x="169" y="25" fontSize="10" fontWeight="700" fill="#1d4f94">1. Hold Create</text>
            <text x="169" y="37" fontSize="9" fill="#5f636b">(left of touchpad)</text>
          </>
        )}
      </g>
      <g {...bindBtn(BTN.OPTIONS)}>
        <rect x="290" y="74" width="8" height="16" rx="4" fill={activeFill(on(BTN.OPTIONS))} stroke={activeStroke(on(BTN.OPTIONS))} strokeWidth="1.3" />
      </g>

      {/* D-pad */}
      <g>
        <rect x="97" y="88" width="18" height="22" rx="4" fill={activeFill(on(BTN.UP))} stroke={activeStroke(on(BTN.UP))} strokeWidth="1.3" {...bindBtn(BTN.UP)} />
        <rect x="97" y="130" width="18" height="22" rx="4" fill={activeFill(on(BTN.DOWN))} stroke={activeStroke(on(BTN.DOWN))} strokeWidth="1.3" {...bindBtn(BTN.DOWN)} />
        <rect x="74" y="111" width="22" height="18" rx="4" fill={activeFill(on(BTN.LEFT))} stroke={activeStroke(on(BTN.LEFT))} strokeWidth="1.3" {...bindBtn(BTN.LEFT)} />
        <rect x="116" y="111" width="22" height="18" rx="4" fill={activeFill(on(BTN.RIGHT))} stroke={activeStroke(on(BTN.RIGHT))} strokeWidth="1.3" {...bindBtn(BTN.RIGHT)} />
        <circle cx="106" cy="120" r="4" fill="#e6e6e9" />
      </g>

      {/* Face buttons: Triangle, Circle, Cross, Square */}
      <g {...bindBtn(BTN.TRIANGLE)}>
        <circle cx="334" cy="96" r="12" fill={activeFill(on(BTN.TRIANGLE))} stroke={activeStroke(on(BTN.TRIANGLE))} strokeWidth="1.4" />
        <path d="M334 90 L340 100 L328 100 Z" fill="none" stroke={on(BTN.TRIANGLE) ? "#fff" : "#12866f"} strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <g {...bindBtn(BTN.CIRCLE)}>
        <circle cx="358" cy="120" r="12" fill={activeFill(on(BTN.CIRCLE))} stroke={activeStroke(on(BTN.CIRCLE))} strokeWidth="1.4" />
        <circle cx="358" cy="120" r="5" fill="none" stroke={on(BTN.CIRCLE) ? "#fff" : "#b42318"} strokeWidth="1.6" />
      </g>
      <g {...bindBtn(BTN.CROSS)}>
        <circle cx="334" cy="144" r="12" fill={activeFill(on(BTN.CROSS))} stroke={activeStroke(on(BTN.CROSS))} strokeWidth="1.4" />
        <path d="M329 139 L339 149 M339 139 L329 149" stroke={on(BTN.CROSS) ? "#fff" : "#2569c2"} strokeWidth="1.7" strokeLinecap="round" />
      </g>
      <g {...bindBtn(BTN.SQUARE)}>
        <circle cx="310" cy="120" r="12" fill={activeFill(on(BTN.SQUARE))} stroke={activeStroke(on(BTN.SQUARE))} strokeWidth="1.4" />
        <rect x="305.5" y="115.5" width="9" height="9" rx="1" fill="none" stroke={on(BTN.SQUARE) ? "#fff" : "#7c3aa8"} strokeWidth="1.6" />
      </g>

      {/* Left analog stick */}
      <g
        style={interactive ? { cursor: "grab" } : undefined}
        onPointerDown={interactive ? e => { e.preventDefault(); try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* ignore */ } dragRef.current = "left"; stickFromEvent(e, "left"); } : undefined}
      >
        <circle cx="156" cy="158" r="24" fill="#ebecef" stroke="#d4d7dd" strokeWidth="1.4" />
        <circle
          cx={156 + lxPx}
          cy={158 + lyPx}
          r="15"
          fill={Math.abs(state.lx) > 0 || Math.abs(state.ly) > 0 || on(BTN.L3) ? "#2569c2" : "#2b2d31"}
          stroke="#18191b"
          strokeWidth="1.4"
        />
        <text x={156 + lxPx} y={161 + lyPx} textAnchor="middle" fontSize="9" fontWeight="600" fill="#fff">L</text>
      </g>

      {/* Right analog stick */}
      <g
        style={interactive ? { cursor: "grab" } : undefined}
        onPointerDown={interactive ? e => { e.preventDefault(); try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* ignore */ } dragRef.current = "right"; stickFromEvent(e, "right"); } : undefined}
      >
        <circle cx="284" cy="158" r="24" fill="#ebecef" stroke="#d4d7dd" strokeWidth="1.4" />
        <circle
          cx={284 + rxPx}
          cy={158 + ryPx}
          r="15"
          fill={Math.abs(state.rx) > 0 || Math.abs(state.ry) > 0 || on(BTN.R3) ? "#2569c2" : "#2b2d31"}
          stroke="#18191b"
          strokeWidth="1.4"
        />
        <text x={284 + rxPx} y={161 + ryPx} textAnchor="middle" fontSize="9" fontWeight="600" fill="#fff">R</text>
      </g>

      {/* Center PS button */}
      {!connected && !interactive && !compact && (
        <circle cx="220" cy="158" r="15" fill="#eaf1fb" stroke="#2569c2" strokeWidth="1.5" strokeDasharray="3 2.5" />
      )}
      <circle
        cx="220"
        cy="158"
        r="9"
        fill={!connected && !interactive ? "#2569c2" : connected ? "#eaf1fb" : "#fff"}
        stroke={!connected && !interactive ? "#1d4f94" : connected ? "#2569c2" : "#c9ccd2"}
        strokeWidth="1.5"
      />
      <text x="220" y="161" textAnchor="middle" fontSize="7.5" fontWeight="700" fill={!connected && !interactive ? "#fff" : connected ? "#1d4f94" : "#6e727a"}>PS</text>
      {!connected && !interactive && !compact && (
        <>
          <path d="M220 173 L220 218" fill="none" stroke="#2569c2" strokeWidth="1.3" />
          <text x="220" y="232" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1d4f94">2. + Hold PS (3–5 sec, controller off first)</text>
          <text x="220" y="246" textAnchor="middle" fontSize="9.5" fill="#5f636b">Lightbar flashes double-blue → pair in Bluetooth</text>
        </>
      )}
    </svg>
  );
}
