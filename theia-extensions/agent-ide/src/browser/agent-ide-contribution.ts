/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { inject, injectable } from '@theia/core/shared/inversify';
import { CommandContribution, CommandRegistry, MenuContribution, MenuModelRegistry } from '@theia/core/lib/common';
import { ChatService } from '@theia/ai-chat';
import { TaskService } from '@theia/task/lib/browser/task-service';
import { TaskWatcher } from '@theia/task/lib/common/task-watcher';
import { TaskScope } from '@theia/task/lib/common/task-protocol';
import { PreferenceService } from '@theia/core/lib/common/preferences/preference-service';
import { MessageService } from '@theia/core/lib/common/message-service';
import { Disposable } from '@theia/core/lib/common/disposable';

const AGENT_IDE_APPLY_ALL = 'agent-ide:apply-all-changes';
const AGENT_IDE_REVERT_ALL = 'agent-ide:revert-all-changes';
const AGENT_IDE_APPLY_AND_VERIFY = 'agent-ide:apply-and-verify';

@injectable()
export class AgentIdeContribution implements CommandContribution, MenuContribution {
  @inject(ChatService)
  protected readonly chatService: ChatService;

  @inject(TaskService)
  protected readonly taskService: TaskService;

  @inject(TaskWatcher)
  protected readonly taskWatcher: TaskWatcher;

  @inject(PreferenceService)
  protected readonly preferenceService: PreferenceService;

  @inject(MessageService)
  protected readonly messageService: MessageService;

  registerCommands(commands: CommandRegistry): void {
    commands.registerCommand(
      { id: AGENT_IDE_APPLY_ALL, label: 'Agent IDE: Apply All Changes in Chat' },
      { execute: () => this.applyAllChanges() }
    );
    commands.registerCommand(
      { id: AGENT_IDE_REVERT_ALL, label: 'Agent IDE: Revert All Changes in Chat' },
      { execute: () => this.revertAllChanges() }
    );
    commands.registerCommand(
      { id: AGENT_IDE_APPLY_AND_VERIFY, label: 'Agent IDE: Apply Changes and Run Verification' },
      { execute: () => this.applyAndRunVerification() }
    );
  }

  registerMenus(menus: MenuModelRegistry): void {
    // Command Palette에서 "Agent IDE"로 검색 가능
    menus.registerMenuAction(['agent-ide'], {
      commandId: AGENT_IDE_APPLY_ALL,
      label: 'Apply All Changes in Chat',
    });
    menus.registerMenuAction(['agent-ide'], {
      commandId: AGENT_IDE_REVERT_ALL,
      label: 'Revert All Changes in Chat',
    });
    menus.registerMenuAction(['agent-ide'], {
      commandId: AGENT_IDE_APPLY_AND_VERIFY,
      label: 'Apply Changes and Run Verification',
    });
  }

  protected async applyAllChanges(): Promise<void> {
    const session = this.chatService.getActiveSession();
    if (!session) {
      this.messageService.info('No active chat session.');
      return;
    }
    const changeSet = session.model.changeSet;
    const elements = changeSet.getElements();
    for (const el of elements) {
      if (el.apply) {
        await el.apply();
      }
    }
    if (elements.length > 0) {
      this.messageService.info(`Applied ${elements.length} change(s).`);
    } else {
      this.messageService.info('No pending changes to apply.');
    }
  }

  protected async revertAllChanges(): Promise<void> {
    const session = this.chatService.getActiveSession();
    if (!session) {
      this.messageService.info('No active chat session.');
      return;
    }
    const changeSet = session.model.changeSet;
    const elements = changeSet.getElements();
    for (const el of elements) {
      if (el.revert) {
        await el.revert();
      }
    }
    if (elements.length > 0) {
      this.messageService.info(`Reverted ${elements.length} change(s).`);
    } else {
      this.messageService.info('No changes to revert.');
    }
  }

  protected async applyAndRunVerification(): Promise<void> {
    const session = this.chatService.getActiveSession();
    if (!session) {
      this.messageService.info('No active chat session.');
      return;
    }
    const changeSet = session.model.changeSet;
    const elements = changeSet.getElements();
    for (const el of elements) {
      if (el.apply) {
        await el.apply();
      }
    }

    const taskLabel = await this.preferenceService.get<string>('agentIde.verificationTaskLabel');
    if (!taskLabel || !taskLabel.trim()) {
      this.messageService.info('Applied changes. Set "agentIde.verificationTaskLabel" to run a verification task.');
      return;
    }

    const token = this.taskService.startUserAction();
    try {
      const taskInfo = await this.taskService.run(token, 'Workspace', taskLabel.trim(), TaskScope.Workspace);
      if (!taskInfo) {
        this.messageService.warn(`Task "${taskLabel}" not found.`);
        return;
      }
      const exitCode = await this.waitForTaskExit(taskInfo.taskId);
      if (exitCode !== 0) {
        const msg = `Verification failed (exit code ${exitCode}). You can ask the agent to fix the errors.`;
        this.messageService.warn(msg);
        await this.chatService.sendRequest(session.id, {
          text: `[Verification result] Exit code: ${exitCode}. Verification task "${taskLabel}" failed. Please fix the errors and try again.`,
        });
      } else {
        this.messageService.info('Verification passed.');
      }
    } catch (e) {
      this.messageService.error(`Verification error: ${e}`);
    }
  }

  protected waitForTaskExit(taskId: number): Promise<number | undefined> {
    return new Promise<number | undefined>(resolve => {
      const disposable: Disposable = this.taskWatcher.onTaskExit(event => {
        if (event.taskId === taskId) {
          disposable.dispose();
          resolve(event.code);
        }
      });
    });
  }
}
