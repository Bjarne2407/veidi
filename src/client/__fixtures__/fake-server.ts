import { postEventsRequestSchema } from "@/contracts/api";
import type { ProgressEvent } from "@/contracts/events";

export class FakeServer {
  events: ProgressEvent[] = [];
  online = true;
  fetch: typeof fetch = (_input, init) => {
    if (!this.online) return Promise.reject(new TypeError("Failed to fetch"));
    if (init?.method === "POST") {
      const body = postEventsRequestSchema.parse(
        JSON.parse(typeof init.body === "string" ? init.body : "{}"),
      ).events;
      for (const e of body) if (!this.events.some((x) => x.id === e.id)) this.events.push(e);
      return Promise.resolve(Response.json({ accepted: body.length }));
    }
    return Promise.resolve(Response.json({ events: this.events }));
  };
}
