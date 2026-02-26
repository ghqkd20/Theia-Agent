/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { injectable } from '@theia/core/shared/inversify';
import type {
  Turn,
  TurnStatusResult,
  AgentExecutionRecord,
  AgentTaskRequest,
  AgentTaskResult,
  UpdateTurnRequest,
} from '../common/agent-protocol';

/**
 * 에이전트 오케스트레이터 서비스 (백엔드).
 * - 턴 단위로 사용자 메시지 처리. 실제 채팅 실행은 프론트엔드 ChatService에서 수행.
 * - Phase 1.2: 인메모리 턴 저장소, 턴 상태 업데이트(PATCH) 지원.
 */
@injectable()
export class AgentOrchestratorService {
  private readonly turnStore = new Map<string, Turn>();

  /** 사용자 메시지 수신 → 턴 생성. 채팅 실행은 프론트 ChatService.sendRequest에서 수행. */
  async handleUserMessage(sessionId: string, content: string): Promise<Turn> {
    const turnId = `turn-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const turn: Turn = {
      id: turnId,
      sessionId,
      status: 'running',
      startedAt: new Date().toISOString(),
    };
    this.turnStore.set(turnId, { ...turn });
    return turn;
  }

  /** 턴 상태 업데이트 (프론트엔드에서 ChatRequestInvocation 완료 시 호출) */
  async updateTurn(turnId: string, update: UpdateTurnRequest): Promise<Turn | undefined> {
    const turn = this.turnStore.get(turnId);
    if (!turn) {
      return undefined;
    }
    const updated: Turn = {
      ...turn,
      ...(update.status !== undefined && { status: update.status }),
      ...(update.userMessageId !== undefined && { userMessageId: update.userMessageId }),
      ...(update.assistantMessageId !== undefined && { assistantMessageId: update.assistantMessageId }),
      ...(update.finishedAt !== undefined && { finishedAt: update.finishedAt }),
    };
    this.turnStore.set(turnId, updated);
    return updated;
  }

  /** 턴 상태 조회 */
  async getTurnStatus(turnId: string): Promise<TurnStatusResult> {
    const turn = this.turnStore.get(turnId);
    if (!turn) {
      return { turnId, status: 'pending' };
    }
    return {
      turnId,
      status: turn.status,
      currentStep: turn.status === 'running' ? 'chat' : undefined,
    };
  }

  /** 턴별 실행 기록 조회 */
  async getExecutionRecords(turnId: string): Promise<AgentExecutionRecord[]> {
    return [];
  }

  /** 작업 요청 (코드 생성/수정/검증) - Phase 1 이후 */
  async runTask(_request: AgentTaskRequest): Promise<AgentTaskResult> {
    return { success: false, error: 'Not implemented' };
  }
}
