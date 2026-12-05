export class EventBus {
  constructor() { this.events = new EventTarget(); }
  on(name, handler) { this.events.addEventListener(name, event => handler(event.detail)); }
  emit(name, detail) { this.events.dispatchEvent(new CustomEvent(name, { detail })); }
}
