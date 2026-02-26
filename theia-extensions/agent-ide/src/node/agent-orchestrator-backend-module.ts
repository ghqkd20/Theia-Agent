/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { ContainerModule } from '@theia/core/shared/inversify';
import { BackendApplicationContribution } from '@theia/core/lib/node/backend-application';
import { AgentOrchestratorService } from './agent-orchestrator-service';
import { AgentOrchestratorEndpoint } from './agent-orchestrator-endpoint';

export default new ContainerModule((bind) => {
  bind(AgentOrchestratorService).toSelf().inSingletonScope();
  bind(AgentOrchestratorEndpoint).toSelf().inSingletonScope();
  bind(BackendApplicationContribution).toService(AgentOrchestratorEndpoint);
});
