export class InputManager {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.keys = new Set();
    this.pointer = { id:null, x:0, y:0, down:false };
    this.touch = { left:false, right:false, jump:false };
    this.isTouch = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;

    this.bindKeyboard();
    this.bindPointer();
    this.bindTouchButton("#touchLeft", "left");
    this.bindTouchButton("#touchRight", "right");
    this.bindTouchButton("#touchJump", "jump", true);
  }

  bindKeyboard() {
    addEventListener("keydown", event => {
      const key = event.key.toLowerCase();

      if (["arrowup","arrowdown","arrowleft","arrowright"," "].includes(key)) {
        event.preventDefault();
      }

      if (!event.repeat) {
        const gravityByKey = {
          "1":"down", "&":"down",
          "2":"up", "é":"up",
          "3":"left", '"':"left",
          "4":"right", "'":"right",
          "5":"erase", "(":"erase"
        };

        if (gravityByKey[key]) this.callbacks.onSelectGravity?.(gravityByKey[key]);
        if (key === "r") this.callbacks.onRestart?.();
        if (key === "escape" || key === "p") this.callbacks.onPause?.();
        if (key === "z" || key === "w" || key === "arrowup" || key === " ") {
          this.callbacks.onJump?.();
        }
        if (key === "u" || (key === "z" && (event.ctrlKey || event.metaKey))) {
          this.callbacks.onUndo?.();
        }
      }

      this.keys.add(key);
    });

    addEventListener("keyup", event => {
      this.keys.delete(event.key.toLowerCase());
    });

    addEventListener("blur", () => {
      this.keys.clear();
      this.touch.left = false;
      this.touch.right = false;
      this.touch.jump = false;
      this.endPointer();
    });
  }

  bindPointer() {
    this.canvas.addEventListener("pointerdown", event => {
      event.preventDefault();
      this.pointer = {
        id:event.pointerId,
        x:event.clientX,
        y:event.clientY,
        down:true
      };
      this.canvas.setPointerCapture?.(event.pointerId);
      this.callbacks.onPaintStart?.(event.clientX, event.clientY, event);
    });

    this.canvas.addEventListener("pointermove", event => {
      if (!this.pointer.down || this.pointer.id !== event.pointerId) return;
      event.preventDefault();
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      this.callbacks.onPaintMove?.(event.clientX, event.clientY, event);
    });

    const end = event => {
      if (this.pointer.id !== event.pointerId) return;
      this.endPointer(event);
    };

    this.canvas.addEventListener("pointerup", end);
    this.canvas.addEventListener("pointercancel", end);
    this.canvas.addEventListener("contextmenu", event => event.preventDefault());
  }

  endPointer(event = null) {
    if (!this.pointer.down) return;
    this.pointer.down = false;
    this.pointer.id = null;
    this.callbacks.onPaintEnd?.(event);
  }

  bindTouchButton(selector, property, jump = false) {
    const button = document.querySelector(selector);
    if (!button) return;

    const press = event => {
      event.preventDefault();
      event.stopPropagation();
      this.touch[property] = true;
      if (jump) this.callbacks.onJump?.();
    };

    const release = event => {
      event.preventDefault();
      event.stopPropagation();
      this.touch[property] = false;
    };

    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
    button.addEventListener("contextmenu", event => event.preventDefault());
  }

  horizontalAxis() {
    let axis = 0;
    if (this.keys.has("q") || this.keys.has("a") || this.keys.has("arrowleft") || this.touch.left) axis -= 1;
    if (this.keys.has("d") || this.keys.has("arrowright") || this.touch.right) axis += 1;
    return axis;
  }

  jumpHeld() {
    return this.keys.has("z") || this.keys.has("w") ||
           this.keys.has("arrowup") || this.keys.has(" ") ||
           this.touch.jump;
  }
}
