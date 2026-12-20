// The window's WebSocket talks to the scripted daemon in the parent page, using the project's own protocol.
(window as any).WebSocket = class {
  static OPEN = 1; readyState = 0; onopen: any; onmessage: any; onclose: any; onerror: any;
  constructor() { setTimeout(() => { this.readyState = 1; (parent as any).daemon.join(this); this.onopen?.(); }, 50); }
  send(d: string) { (parent as any).daemon.receive(this, JSON.parse(d)); }
  push(m: unknown) { this.onmessage?.({ data: JSON.stringify(m) }); }
  close() { this.readyState = 3; }
};
