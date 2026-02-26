/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { ContainerModule } from '@theia/core/shared/inversify';
import { CommandContribution, MenuContribution } from '@theia/core/lib/common';
import { PreferenceContribution } from '@theia/core/lib/common/preferences/preference-schema';
import { bindToolProvider } from '@theia/ai-core';
import { ChatService } from '@theia/ai-chat/lib/common/chat-service';
import { AgentOrchestratorClient } from './agent-orchestrator-client';
import { AgentOrchestratorChatServiceWrapper } from './agent-orchestrator-chat-service-wrapper';
import { ReadFileAgentTool, WriteFileAgentTool, RunTerminalCommandAgentTool } from './agent-ide-tools';
import { AgentIdeContribution } from './agent-ide-contribution';
import { AGENT_IDE_PREFERENCE_SCHEMA } from './agent-ide-preferences';

export default new ContainerModule((bind, unbind, isBound, rebind) => {
  bind(AgentOrchestratorClient).toSelf().inSingletonScope();
  bind(AgentOrchestratorChatServiceWrapper).toSelf().inSingletonScope();
  rebind(ChatService).toService(AgentOrchestratorChatServiceWrapper);

  bindToolProvider(ReadFileAgentTool, bind);
  bindToolProvider(WriteFileAgentTool, bind);
  bindToolProvider(RunTerminalCommandAgentTool, bind);

  bind(AgentIdeContribution).toSelf().inSingletonScope();
  bind(PreferenceContribution).toConstantValue({ schema: AGENT_IDE_PREFERENCE_SCHEMA });
  bind(CommandContribution).toService(AgentIdeContribution);
  bind(MenuContribution).toService(AgentIdeContribution);
});
