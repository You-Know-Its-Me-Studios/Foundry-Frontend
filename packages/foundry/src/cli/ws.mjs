import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

/**
 * Minimal zero-dependency RFC 6455 WebSocket connection over a raw Node TCP socket.
 * Supports text (0x1), binary (0x2), close (0x8), ping (0x9), and pong (0xA) frames.
 */
export class MinimalWebSocket extends EventEmitter {
  constructor(socket, head) {
    super();
    this.socket = socket;
    this.readyState = 1; // OPEN
    this.buffer = head?.length ? Buffer.from(head) : Buffer.alloc(0);

    socket.on("data", chunk => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this._drain();
    });
    socket.on("close", () => {
      if (this.readyState !== 3) {
        this.readyState = 3;
        this.emit("close", 1006, "");
      }
    });
    socket.on("error", err => this.emit("error", err));
    if (this.buffer.length) this._drain();
  }

  _drain() {
    while (this.buffer.length >= 2) {
      const b0 = this.buffer[0];
      const b1 = this.buffer[1];
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (this.buffer.length < 4) return;
        payloadLen = this.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (this.buffer.length < 10) return;
        const hi = this.buffer.readUInt32BE(2);
        const lo = this.buffer.readUInt32BE(6);
        payloadLen = hi * 2 ** 32 + lo;
        offset = 10;
      }

      const maskLen = masked ? 4 : 0;
      const frameLen = offset + maskLen + payloadLen;
      if (this.buffer.length < frameLen) return;

      const mask = masked ? this.buffer.subarray(offset, offset + 4) : null;
      const payload = Buffer.from(this.buffer.subarray(offset + maskLen, frameLen));
      if (mask) {
        for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
      }
      this.buffer = this.buffer.subarray(frameLen);

      if (opcode === 0x1) {
        this.emit("message", payload.toString("utf8"), false);
      } else if (opcode === 0x2) {
        this.emit("message", payload, true);
      } else if (opcode === 0x9) {
        this._writeFrame(0x0a, payload);
      } else if (opcode === 0x8) {
        this.close(1000);
        return;
      }
    }
  }

  _writeFrame(opcode, payload) {
    if (this.readyState !== 1) return;
    const data = Buffer.isBuffer(payload) ? payload : Buffer.from(payload);
    const len = data.length;
    let header;
    if (len < 126) {
      header = Buffer.alloc(2);
      header[0] = 0x80 | opcode;
      header[1] = len;
    } else if (len < 65536) {
      header = Buffer.alloc(4);
      header[0] = 0x80 | opcode;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x80 | opcode;
      header[1] = 127;
      header.writeUInt32BE(Math.floor(len / 2 ** 32), 2);
      header.writeUInt32BE(len >>> 0, 6);
    }
    try {
      this.socket.write(Buffer.concat([header, data]));
    } catch {
      this.close(1006);
    }
  }

  sendText(text) {
    this._writeFrame(0x1, Buffer.from(String(text), "utf8"));
  }

  sendBinary(buf) {
    this._writeFrame(0x2, Buffer.isBuffer(buf) ? buf : Buffer.from(buf));
  }

  close(code = 1000) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    try {
      const buf = Buffer.alloc(2);
      buf.writeUInt16BE(code, 0);
      const header = Buffer.from([0x88, 2]);
      this.socket.write(Buffer.concat([header, buf]));
      this.socket.end();
    } catch {
      this.socket.destroy();
    }
    this.emit("close", code, "");
  }
}

export function acceptWebSocket(req, socket, head) {
  const key = req.headers["sec-websocket-key"];
  if (!key || typeof key !== "string") {
    socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
    socket.destroy();
    return null;
  }
  const accept = createHash("sha1").update(key + WS_GUID).digest("base64");
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
      "Upgrade: websocket\r\n" +
      "Connection: Upgrade\r\n" +
      `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
  );
  return new MinimalWebSocket(socket, head);
}
