import { Injectable, type MessageEvent } from '@nestjs/common';
import {
  Subject,
  interval,
  map,
  merge,
  type Observable,
} from 'rxjs';

export type StreamChannel = 'health' | 'events' | 'incidents';

const HEARTBEAT_INTERVAL_MS = 15_000;

@Injectable()
export class StreamsService {
  private readonly subjects: Record<StreamChannel, Subject<MessageEvent>> = {
    health: new Subject<MessageEvent>(),
    events: new Subject<MessageEvent>(),
    incidents: new Subject<MessageEvent>(),
  };

  emit(channel: StreamChannel, type: string, data: unknown): void {
    this.subjects[channel].next({
      type,
      data: data as string | object,
    });
  }

  subscribe(channel: StreamChannel): Observable<MessageEvent> {
    const heartbeat$ = interval(HEARTBEAT_INTERVAL_MS).pipe(
      map((): MessageEvent => ({
        type: 'heartbeat',
        data: { channel, timestamp: new Date().toISOString() },
      })),
    );

    return merge(this.subjects[channel].asObservable(), heartbeat$);
  }
}
