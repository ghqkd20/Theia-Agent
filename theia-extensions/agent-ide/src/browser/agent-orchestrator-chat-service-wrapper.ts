/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { inject, injectable } from '@theia/core/shared/inversify';
import {
  ChatService,
  ChatSession,
  ChatRequest,
  ChatRequestInvocation,
  SessionOptions,
  ChatAgent,
  ChatAgentLocation,
  ParsedChatRequest,
} from '@theia/ai-chat';
import { FrontendChatServiceImpl } from '@theia/ai-chat/lib/browser/frontend-chat-service';
import { URI } from '@theia/core';
import { PreferenceService } from '@theia/core/lib/common/preferences/preference-service';
import { AgentOrchestratorClient } from './agent-orchestrator-client';

/**
 * ChatService 래퍼: 모든 sendRequest가 오케스트레이터 턴을 생성·추적하도록 함.
 * 턴 타임아웃(agentIde.turnTimeoutMs) 시 취소.
 */
@injectable()
export class AgentOrchestratorChatServiceWrapper implements ChatService {
  @inject(FrontendChatServiceImpl)
  protected readonly inner: FrontendChatServiceImpl;

  @inject(AgentOrchestratorClient)
  protected readonly orchestratorClient: AgentOrchestratorClient;

  @inject(PreferenceService)
  protected readonly preferenceService: PreferenceService;

  get onSessionEvent() {
    return this.inner.onSessionEvent;
  }

  getSession(id: string): ChatSession | undefined {
    return this.inner.getSession(id);
  }

  getSessions(): ChatSession[] {
    return this.inner.getSessions();
  }

  createSession(
    location?: ChatAgentLocation,
    options?: SessionOptions,
    pinnedAgent?: ChatAgent
  ): ChatSession {
    return this.inner.createSession(location, options, pinnedAgent);
  }

  deleteSession(sessionId: string): Promise<void> {
    return this.inner.deleteSession(sessionId);
  }

  getActiveSession(): ChatSession | undefined {
    return this.inner.getActiveSession();
  }

  setActiveSession(sessionId: string, options?: SessionOptions): void {
    return this.inner.setActiveSession(sessionId, options);
  }

  async sendRequest(sessionId: string, request: ChatRequest): Promise<ChatRequestInvocation | undefined> {
    const turn = await this.orchestratorClient.createTurn(sessionId, request.text);
    const invocation = await this.inner.sendRequest(sessionId, request);
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (invocation) {
      invocation.requestCompleted.then(async req => {
        this.orchestratorClient.updateTurn(turn.id, { userMessageId: req.id }).catch(() => {});
        const timeoutMs = await this.preferenceService.get<number>('agentIde.turnTimeoutMs');
        if (typeof timeoutMs === 'number' && timeoutMs > 0) {
          timeoutId = setTimeout(() => {
            this.inner.cancelRequest(sessionId, req.id).catch(() => {});
            this.orchestratorClient.updateTurn(turn.id, {
              status: 'failed',
              finishedAt: new Date().toISOString(),
              error: 'Turn timeout',
            }).catch(() => {});
          }, timeoutMs);
        }
      });
      invocation.responseCreated.then(resp => {
        this.orchestratorClient.updateTurn(turn.id, { assistantMessageId: resp.id }).catch(() => {});
      });
      invocation.responseCompleted.then(resp => {
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = undefined;
        }
        const status = resp.isError ? 'failed' : 'completed';
        const finishedAt = new Date().toISOString();
        this.orchestratorClient.updateTurn(turn.id, {
          status,
          finishedAt,
          error: resp.errorObject?.message,
        }).catch(() => {});
      });
    }
    return invocation;
  }

  deleteChangeSet(sessionId: string): void {
    return this.inner.deleteChangeSet(sessionId);
  }

  deleteChangeSetElement(sessionId: string, uri: URI): void {
    return this.inner.deleteChangeSetElement(sessionId, uri);
  }

  cancelRequest(sessionId: string, requestId: string): Promise<void> {
    return this.inner.cancelRequest(sessionId, requestId);
  }

  getAgent(parsedRequest: ParsedChatRequest, session: ChatSession) {
    return this.inner.getAgent(parsedRequest, session);
  }

  getOrRestoreSession(sessionId: string): Promise<ChatSession | undefined> {
    return this.inner.getOrRestoreSession(sessionId);
  }

  getPersistedSessions() {
    return this.inner.getPersistedSessions();
  }

  hasPersistedSessions() {
    return this.inner.hasPersistedSessions();
  }
}
