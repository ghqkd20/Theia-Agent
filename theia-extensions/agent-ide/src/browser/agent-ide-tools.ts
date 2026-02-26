/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { inject, injectable } from '@theia/core/shared/inversify';
import { ToolProvider, ToolRequest } from '@theia/ai-core';
import { BinaryBuffer } from '@theia/core/lib/common/buffer';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { WorkspaceService } from '@theia/workspace/lib/browser';
import { TerminalService } from '@theia/terminal/lib/browser/base/terminal-service';
import { ApplicationShell } from '@theia/core/lib/browser';
import { waitForEvent } from '@theia/core/lib/common/promise-util';

const PROVIDER_NAME = 'agent-ide';

/** 파일 읽기 도구: 워크스페이스 내 파일 내용 반환 */
@injectable()
export class ReadFileAgentTool implements ToolProvider {
  static readonly ID = 'agent_ide_read_file';

  @inject(FileService)
  protected readonly fileService: FileService;

  @inject(WorkspaceService)
  protected readonly workspaceService: WorkspaceService;

  getTool(): ToolRequest {
    return {
      id: ReadFileAgentTool.ID,
      name: ReadFileAgentTool.ID,
      providerName: PROVIDER_NAME,
      description: 'Read the contents of a file in the workspace. Path is relative to workspace root.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path to the file from workspace root' },
        },
        required: ['path'],
      },
      handler: async (arg_string: string) => {
        try {
          const { path: relPath } = JSON.parse(arg_string) as { path: string };
          const roots = await this.workspaceService.roots;
          if (roots.length === 0) {
            return JSON.stringify({ error: 'No workspace opened' });
          }
          const uri = roots[0].resource.resolve(relPath);
          const stat = await this.fileService.resolve(uri);
          if (stat.isDirectory) {
            return JSON.stringify({ error: 'Path is a directory, not a file' });
          }
          const fileContent = await this.fileService.readFile(uri);
          const text = fileContent.value.toString();
          return JSON.stringify({ path: relPath, content: text });
        } catch (e) {
          return JSON.stringify({ error: String(e) });
        }
      },
    };
  }
}

/** 파일 쓰기 도구: 워크스페이스 내 파일에 내용 기록 */
@injectable()
export class WriteFileAgentTool implements ToolProvider {
  static readonly ID = 'agent_ide_write_file';

  @inject(FileService)
  protected readonly fileService: FileService;

  @inject(WorkspaceService)
  protected readonly workspaceService: WorkspaceService;

  getTool(): ToolRequest {
    return {
      id: WriteFileAgentTool.ID,
      name: WriteFileAgentTool.ID,
      providerName: PROVIDER_NAME,
      description: 'Write or overwrite a file in the workspace. Path is relative to workspace root. Creates parent dirs if needed.',
      parameters: {
        type: 'object',
        properties: {
          path: { type: 'string', description: 'Relative path to the file from workspace root' },
          content: { type: 'string', description: 'Content to write' },
        },
        required: ['path', 'content'],
      },
      handler: async (arg_string: string) => {
        try {
          const { path: relPath, content } = JSON.parse(arg_string) as { path: string; content: string };
          const roots = await this.workspaceService.roots;
          if (roots.length === 0) {
            return JSON.stringify({ error: 'No workspace opened' });
          }
          const uri = roots[0].resource.resolve(relPath);
          await this.fileService.writeFile(uri, BinaryBuffer.fromString(content));
          return JSON.stringify({ path: relPath, written: true });
        } catch (e) {
          return JSON.stringify({ error: String(e) });
        }
      },
    };
  }
}

/** 터미널 명령 실행 도구: 명령을 터미널 버퍼에 넣고 실행(사용자 확인 가능). */
@injectable()
export class RunTerminalCommandAgentTool implements ToolProvider {
  static readonly ID = 'agent_ide_run_terminal_command';

  @inject(TerminalService)
  protected readonly terminalService: TerminalService;

  @inject(ApplicationShell)
  protected readonly shell: ApplicationShell;

  getTool(): ToolRequest {
    return {
      id: RunTerminalCommandAgentTool.ID,
      name: RunTerminalCommandAgentTool.ID,
      providerName: PROVIDER_NAME,
      description: 'Run a shell command in the IDE terminal. The command is sent to the terminal buffer; user may need to confirm execution.',
      parameters: {
        type: 'object',
        properties: {
          command: { type: 'string', description: 'The full shell command to run' },
        },
        required: ['command'],
      },
      confirmAlwaysAllow: true,
      handler: async (arg_string: string) => {
        try {
          const { command } = JSON.parse(arg_string) as { command: string };
          let terminal = this.terminalService.lastUsedTerminal;
          if (!terminal || terminal.isDisposed) {
            terminal = await this.terminalService.newTerminal({});
            this.terminalService.open(terminal, { mode: 'activate' });
            await terminal.start();
            await waitForEvent(terminal.onOutput, 3000);
          } else {
            this.terminalService.open(terminal, { mode: 'activate' });
          }
          terminal.sendText(command);
          return JSON.stringify({ sent: true, command });
        } catch (e) {
          return JSON.stringify({ error: String(e) });
        }
      },
    };
  }
}
