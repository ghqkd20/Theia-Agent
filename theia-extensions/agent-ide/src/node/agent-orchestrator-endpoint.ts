/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { inject, injectable } from '@theia/core/shared/inversify';
import { BackendApplicationContribution } from '@theia/core/lib/node/backend-application';
import { Application, Router, Request, Response } from '@theia/core/shared/express';
import { json } from 'body-parser';
import { ILogger } from '@theia/core/lib/common';
import type { TurnStatus, UpdateTurnRequest } from '../common/agent-protocol';
import { AgentOrchestratorService } from './agent-orchestrator-service';

@injectable()
export class AgentOrchestratorEndpoint implements BackendApplicationContribution {
  protected static PATH = '/agent-orchestrator';

  @inject(ILogger)
  protected readonly logger: ILogger;

  @inject(AgentOrchestratorService)
  protected readonly orchestrator: AgentOrchestratorService;

  configure(app: Application): void {
    const router = Router();
    app.use(json());
    router.post('/message', (req, res) => this.handleSendMessage(req, res));
    router.get('/turn/:turnId/status', (req, res) => this.handleGetTurnStatus(req, res));
    router.patch('/turn/:turnId', (req, res) => this.handleUpdateTurn(req, res));
    router.get('/turn/:turnId/records', (req, res) => this.handleGetExecutionRecords(req, res));
    app.use(AgentOrchestratorEndpoint.PATH, router);
  }

  private async handleSendMessage(request: Request, response: Response): Promise<void> {
    try {
      const { sessionId, content } = request.body as { sessionId: string; content: string };
      if (!sessionId || typeof content !== 'string') {
        response.status(400).json({ error: 'sessionId and content required' });
        return;
      }
      const turn = await this.orchestrator.handleUserMessage(sessionId, content);
      response.json(turn);
    } catch (e) {
      this.logger.error('AgentOrchestrator sendMessage failed', e);
      response.status(500).json({ error: String(e) });
    }
  }

  private async handleGetTurnStatus(request: Request, response: Response): Promise<void> {
    try {
      const turnId = request.params['turnId'];
      if (!turnId) {
        response.status(400).json({ error: 'turnId required' });
        return;
      }
      const status = await this.orchestrator.getTurnStatus(turnId);
      response.json(status);
    } catch (e) {
      this.logger.error('AgentOrchestrator getTurnStatus failed', e);
      response.status(500).json({ error: String(e) });
    }
  }

  private async handleUpdateTurn(request: Request, response: Response): Promise<void> {
    try {
      const turnId = request.params['turnId'];
      if (!turnId) {
        response.status(400).json({ error: 'turnId required' });
        return;
      }
      const body = request.body as { status?: string; userMessageId?: string; assistantMessageId?: string; finishedAt?: string; error?: string };
      const validStatuses: TurnStatus[] = ['pending', 'running', 'completed', 'failed'];
      if (body.status && !validStatuses.includes(body.status as TurnStatus)) {
        response.status(400).json({ error: 'Invalid status' });
        return;
      }
      const update: UpdateTurnRequest = {
        ...(body.status && { status: body.status as TurnStatus }),
        ...(body.userMessageId && { userMessageId: body.userMessageId }),
        ...(body.assistantMessageId && { assistantMessageId: body.assistantMessageId }),
        ...(body.finishedAt && { finishedAt: body.finishedAt }),
        ...(body.error !== undefined && { error: body.error }),
      };
      const updated = await this.orchestrator.updateTurn(turnId, update);
      if (!updated) {
        response.status(404).json({ error: 'Turn not found' });
        return;
      }
      response.json(updated);
    } catch (e) {
      this.logger.error('AgentOrchestrator updateTurn failed', e);
      response.status(500).json({ error: String(e) });
    }
  }

  private async handleGetExecutionRecords(request: Request, response: Response): Promise<void> {
    try {
      const turnId = request.params['turnId'];
      if (!turnId) {
        response.status(400).json({ error: 'turnId required' });
        return;
      }
      const records = await this.orchestrator.getExecutionRecords(turnId);
      response.json(records);
    } catch (e) {
      this.logger.error('AgentOrchestrator getExecutionRecords failed', e);
      response.status(500).json({ error: String(e) });
    }
  }
}
