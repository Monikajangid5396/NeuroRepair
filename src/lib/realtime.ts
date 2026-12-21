/**
 * Reusable Realtime Event Connection Manager
 * Handles exponential backoff, duplicate event ID protection, and clean teardown.
 */
export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export interface RealtimeEvent {
  id: string;
  type: string;
  payload: unknown;
  sequence?: number;
}

export class RealtimeManager {
  private seenIds = new Set<string>();
  private lastSequence = -1;
  private retryCount = 0;
  private readonly maxRetries = 5;
  private readonly baseDelayMs = 800;

  shouldAccept(event: RealtimeEvent): boolean {
    if (this.seenIds.has(event.id)) return false;
    if (typeof event.sequence === 'number' && event.sequence <= this.lastSequence) return false;
    this.seenIds.add(event.id);
    if (this.seenIds.size > 500) {
      const oldest = this.seenIds.values().next().value;
      if (oldest) this.seenIds.delete(oldest);
    }
    if (typeof event.sequence === 'number') {
      this.lastSequence = event.sequence;
    }
    return true;
  }

  getNextBackoffMs(): number | null {
    if (this.retryCount >= this.maxRetries) return null;
    const delay = this.baseDelayMs * Math.pow(2, this.retryCount);
    this.retryCount += 1;
    return Math.min(delay, 16_000);
  }

  resetBackoff(): void {
    this.retryCount = 0;
  }

  reset(): void {
    this.seenIds.clear();
    this.lastSequence = -1;
    this.retryCount = 0;
  }
}
