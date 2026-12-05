import type { GameMode, PlayerInput } from '../shared/types.ts';

export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  public mouseDownLeft = false;
  public mouseDownRight = false;
  public mouseNdcX = 0;
  public mouseNdcY = 0;
  public mouseActive = false;
  public touchMoveRight = 0;
  public touchMoveBack = 0;
  public touchBasic = false;
  public touchBlocking = false;
  public touchJump = false;
  public touchInteract = false;
  private prevGamepadButtons: boolean[] = [];

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    this.resetTouchInputs();
  };

  public resetTouchInputs() {
    this.touchMoveRight = 0;
    this.touchMoveBack = 0;
    this.touchBasic = false;
    this.touchBlocking = false;
    this.touchJump = false;
    this.touchInteract = false;
  }

  public setTouchJoystick(right: number, back: number) {
    this.touchMoveRight = Math.max(-1, Math.min(1, right));
    this.touchMoveBack = Math.max(-1, Math.min(1, back));
  }

  public attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  public consumeFlashlightToggle(): boolean {
    if (this.justPressed.has('KeyL')) {
      this.justPressed.delete('KeyL');
      return true;
    }
    return false;
  }

  public getCameraOrbitDelta(dt: number): number {
    let dYaw = 0;
    if (this.keys.has('KeyQ')) dYaw += 2.2 * dt;
    if (this.keys.has('KeyE')) dYaw -= 2.2 * dt;
    return dYaw;
  }

  public consumeQuickSlotPress(slot: 0 | 1): number | null {
    const codes =
      slot === 0
        ? [
            'Digit1',
            'Digit2',
            'Digit3',
            'Digit4',
            'Digit5',
            'Digit6',
            'Digit7',
            'Digit8',
            'Digit9',
          ]
        : ['KeyI', 'KeyO', 'KeyU', 'Numpad1', 'Numpad2', 'Numpad3'];

    for (let i = 0; i < codes.length; i++) {
      if (this.justPressed.has(codes[i])) {
        this.justPressed.delete(codes[i]);
        return i;
      }
    }
    return null;
  }

  private toCameraRelative(
    rawRight: number,
    rawBack: number,
    cameraYaw: number
  ): { moveX: number; moveY: number } {
    if (rawRight === 0 && rawBack === 0) return { moveX: 0, moveY: 0 };
    // Forward is -rawBack along (-sin(yaw), -cos(yaw)); Right is rawRight along (cos(yaw), -sin(yaw))
    const fwd = -rawBack;
    const wx = fwd * -Math.sin(cameraYaw) + rawRight * Math.cos(cameraYaw);
    const wz = fwd * -Math.cos(cameraYaw) + rawRight * -Math.sin(cameraYaw);
    const len = Math.hypot(wx, wz);
    if (len < 0.001) return { moveX: 0, moveY: 0 };
    return {
      moveX: Math.max(-1, Math.min(1, wx / len)),
      moveY: Math.max(-1, Math.min(1, wz / len)),
    };
  }

  private getPrimaryGamepad(): Gamepad | null {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (const p of pads) {
      if (p && p.connected) return p;
    }
    return null;
  }

  public getGamepadLookDelta(dt: number): { dYaw: number; dPitch: number } {
    const pad = this.getPrimaryGamepad();
    if (!pad) return { dYaw: 0, dPitch: 0 };
    const rx = Math.abs(pad.axes[2] ?? 0) > 0.16 ? pad.axes[2] : 0;
    const ry = Math.abs(pad.axes[3] ?? 0) > 0.16 ? pad.axes[3] : 0;
    return {
      dYaw: -rx * 2.5 * dt,
      dPitch: -ry * 1.9 * dt,
    };
  }

  public consumeGamepadActions(): {
    quickSlot: number | null;
    toggleHero: boolean;
    toggleSkills: boolean;
    toggleMap: boolean;
    toggleVoice: boolean;
  } {
    const pad = this.getPrimaryGamepad();
    const out = {
      quickSlot: null as number | null,
      toggleHero: false,
      toggleSkills: false,
      toggleMap: false,
      toggleVoice: false,
    };
    if (!pad) {
      this.prevGamepadButtons = [];
      return out;
    }
    const pressedNow = (idx: number) => {
      const cur = Boolean(pad.buttons[idx]?.pressed);
      const prev = Boolean(this.prevGamepadButtons[idx]);
      return cur && !prev;
    };
    // Xbox Layout: 0:A, 1:B, 2:X, 3:Y, 4:LB, 5:RB, 6:LT, 7:RT, 8:View/Back, 9:Menu/Start, 12:Up, 13:Down, 14:Left, 15:Right
    if (pressedNow(4)) out.quickSlot = 0;
    else if (pressedNow(5)) out.quickSlot = 1;
    else if (pressedNow(2)) out.quickSlot = 2;
    else if (pressedNow(3)) out.quickSlot = 3;
    else if (pressedNow(14)) out.quickSlot = 4;
    else if (pressedNow(15)) out.quickSlot = 5;
    if (pressedNow(12)) out.toggleSkills = true;
    if (pressedNow(13)) out.toggleVoice = true;
    if (pressedNow(8)) out.toggleMap = true;
    if (pressedNow(9)) out.toggleHero = true;

    this.prevGamepadButtons = pad.buttons.map((b) => Boolean(b.pressed));
    return out;
  }

  public getPlayer1Input(
    mode: GameMode,
    cameraYaw: number,
    playerWorldX: number,
    playerWorldY: number,
    aimWorld: { x: number; y: number; z?: number } | null,
    aimDir?: { x: number; y: number; z: number } | null
  ): PlayerInput {
    let rawRight = 0;
    let rawBack = 0;
    if (this.keys.has('KeyA')) rawRight -= 1;
    if (this.keys.has('KeyD')) rawRight += 1;
    if (this.keys.has('KeyW')) rawBack -= 1;
    if (this.keys.has('KeyS')) rawBack += 1;

    if (mode !== 'local') {
      if (this.keys.has('ArrowLeft')) rawRight -= 1;
      if (this.keys.has('ArrowRight')) rawRight += 1;
      if (this.keys.has('ArrowUp')) rawBack -= 1;
      if (this.keys.has('ArrowDown')) rawBack += 1;
    }

    const pad = mode !== 'local' ? this.getPrimaryGamepad() : null;
    if (pad) {
      const lx = Math.abs(pad.axes[0] ?? 0) > 0.16 ? pad.axes[0] : 0;
      const ly = Math.abs(pad.axes[1] ?? 0) > 0.16 ? pad.axes[1] : 0;
      rawRight += lx;
      rawBack += ly;
    }

    rawRight += this.touchMoveRight;
    rawBack += this.touchMoveBack;

    const rawMag = Math.hypot(rawRight, rawBack);
    if (rawMag > 1) {
      rawRight /= rawMag;
      rawBack /= rawMag;
    }

    const { moveX, moveY } = this.toCameraRelative(rawRight, rawBack, cameraYaw);

    // First-person aim always tracks camera crosshair direction
    let aimX = aimDir ? aimDir.x : -Math.sin(cameraYaw);
    let aimY = aimDir ? aimDir.y : -Math.cos(cameraYaw);
    const len2d = Math.hypot(aimX, aimY);
    if (len2d > 0.001) {
      aimX /= len2d;
      aimY /= len2d;
    } else {
      aimX = -Math.sin(cameraYaw);
      aimY = -Math.cos(cameraYaw);
    }
    if (aimWorld) {
      const dx = aimWorld.x - playerWorldX;
      const dy = aimWorld.y - playerWorldY;
      const len = Math.hypot(dx, dy);
      if (len > 4) {
        aimX = dx / len;
        aimY = dy / len;
      }
    }
    const aimZ = aimDir
      ? Math.max(-1, Math.min(1, aimDir.z))
      : aimWorld?.z !== undefined
      ? Math.max(-1, Math.min(1, (aimWorld.z - 26) / 420))
      : 0;

    const padBasic = Boolean(pad && (pad.buttons[7]?.pressed || pad.buttons[7]?.value > 0.35));
    const padJump = Boolean(pad && pad.buttons[0]?.pressed);
    const padInteract = Boolean(pad && pad.buttons[1]?.pressed);
    const padSmartPot = Boolean(pad && (pad.buttons[6]?.pressed || pad.buttons[6]?.value > 0.35));

    return {
      moveX,
      moveY,
      aimX,
      aimY,
      aimZ,
      aimDirX: aimDir?.x,
      aimDirY: aimDir?.y,
      aimDirZ: aimDir?.z,
      aimTargetX: aimWorld?.x,
      aimTargetY: aimWorld?.y,
      aimTargetZ: aimWorld?.z,
      basic:
        this.keys.has('KeyF') ||
        padBasic ||
        this.touchBasic ||
        (mode !== 'local' && this.mouseDownLeft),
      blocking:
        this.touchBlocking ||
        (mode !== 'local' && (this.mouseDownRight || this.keys.has('KeyX'))),
      castSkillId: null,
      jump:
        this.keys.has('Space') ||
        padJump ||
        this.touchJump ||
        (mode !== 'local' && this.keys.has('ShiftLeft')),
      potionHp: false,
      potionMp: false,
      potionEnergy: false,
      potionSmart: padSmartPot,
      interact:
        this.keys.has('KeyG') ||
        padInteract ||
        this.touchInteract ||
        (mode !== 'local' && this.keys.has('Enter')),
    };
  }

  public getPlayer2Input(cameraYaw: number): PlayerInput {
    let rawRight = 0;
    let rawBack = 0;
    if (this.keys.has('ArrowLeft')) rawRight -= 1;
    if (this.keys.has('ArrowRight')) rawRight += 1;
    if (this.keys.has('ArrowUp')) rawBack -= 1;
    if (this.keys.has('ArrowDown')) rawBack += 1;

    const { moveX, moveY } = this.toCameraRelative(rawRight, rawBack, cameraYaw);

    return {
      moveX,
      moveY,
      aimX: 0,
      aimY: 0,
      basic: this.keys.has('KeyK') || this.keys.has('Enter') || this.keys.has('Numpad0'),
      blocking: false,
      castSkillId: null,
      jump: this.keys.has('ShiftRight') || this.keys.has('KeyM'),
      potionHp: false,
      potionMp: false,
      potionEnergy: false,
      potionSmart: this.keys.has('KeyP'),
      interact: this.keys.has('KeyN') || this.keys.has('Slash'),
    };
  }
}
