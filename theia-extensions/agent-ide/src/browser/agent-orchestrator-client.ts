/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { injectable } from '@theia/core/shared/inversify';
import { Endpoint } from '@theia/core/lib/browser';
import type {
  Turn,
  TurnStatusResult,
  AgentExecutionRecord,
  SendMessageRequest,
  UpdateTurnRequest,
} from '../common/agent-protocol';

/**
 * 에이전트 오케스트레이터 클라이언트 (프론트엔드).
 * - 백엔드 REST API(/agent-orchestrator) 호출.
 * - Phase 1.2: sendMessage 시 턴 생성 후 ChatService.sendRequest로 실제 채팅 실행, 응답 완료 시 턴 상태 PATCH.
 */
@injectable()
export class AgentOrchestratorClient {
  protected endpoint(): string {
    const url = new Endpoint({ path: 'agent-orchestrator' }).getRestUrl().toString();
    return url.endsWith('/') ? url.slice(0, -1) : url;
  }

  /** 턴만 생성 (POST). 래퍼에서 sendRequest 전 턴 생성용. */
  async createTurn(sessionId: string, content: string): Promise<Turn> {
    const res = await fetch(`${this.endpoint()}/message`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, content } as SendMessageRequest),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || res.statusText);
    }
    return res.json() as Promise<Turn>;
  }

  /** 턴 상태 PATCH */
  async updateTurn(turnId: string, update: UpdateTurnRequest): Promise<void> {
    const res = await fetch(`${this.endpoint()}/turn/${encodeURIComponent(turnId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || res.statusText);
    }
  }

  /**
   * 사용자 메시지 전송 → 현재는 백엔드에 턴만 생성하고 반환.
   * 실제 채팅 실행은 프론트엔드 ChatService 래퍼(AgentOrchestratorChatServiceWrapper)가 담당한다.
   */
  async sendMessage(sessionId: string, content: string): Promise<Turn> {
    return this.createTurn(sessionId, content);
  }

  /** 턴 상태 조회 */
  async getTurnStatus(turnId: string): Promise<TurnStatusResult> {
    const res = await fetch(`${this.endpoint()}/turn/${encodeURIComponent(turnId)}/status`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || res.statusText);
    }
    return res.json() as Promise<TurnStatusResult>;
  }

  /** 턴별 실행 기록 조회 */
  async getExecutionRecords(turnId: string): Promise<AgentExecutionRecord[]> {
    const res = await fetch(`${this.endpoint()}/turn/${encodeURIComponent(turnId)}/records`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || res.statusText);
    }
    return res.json() as Promise<AgentExecutionRecord[]>;
  }

  /**
   * 턴 스트리밍 이벤트.
   * Phase 1.1: 스켈레톤. 실제 스트리밍은 WebSocket/SSE 연동 후 구현.
   */
  onTurnStream(_turnId: string): { dispose: () => void } {
    return { dispose: () => {} };
  }
}
