/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

/**
 * 공통 타입: 턴, 메시지, 실행 기록, 스트리밍, 도구 스키마.
 * 설계 문서: docs/agent-ide-design.md
 */

/** 턴 상태 */
export type TurnStatus = 'pending' | 'running' | 'completed' | 'failed';

/** 한 번의 사용자 메시지 → 에이전트 응답 단위 */
export interface Turn {
  id: string;
  sessionId: string;
  userMessageId?: string;
  assistantMessageId?: string;
  status: TurnStatus;
  startedAt: string; // ISO 8601
  finishedAt?: string;
}

/** 턴 상태 조회 응답 */
export interface TurnStatusResult {
  turnId: string;
  status: TurnStatus;
  currentStep?: string;
  error?: string;
}

/** 스트리밍 청크 타입 */
export type StreamChunkType = 'text' | 'tool_call' | 'turn_done';

/** 스트리밍 이벤트 청크 */
export interface StreamChunk {
  type: StreamChunkType;
  data: TextStreamData | ToolCallStreamData | TurnDoneStreamData;
}

export interface TextStreamData {
  delta: string;
}

export interface ToolCallStreamData {
  name: string;
  args?: Record<string, unknown>;
}

export interface TurnDoneStreamData {
  turnId: string;
  status: TurnStatus;
}

/** 에이전트 실행 기록 타입 */
export type AgentExecutionRecordType = 'code_edit' | 'subagent_call' | 'skill_run' | 'command_run';

/** 검증 상태 */
export type VerificationStatus = 'none' | 'success' | 'failure';

/** 턴 내 실행 기록 */
export interface AgentExecutionRecord {
  id: string;
  turnId: string;
  type: AgentExecutionRecordType;
  subagentId?: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  verificationStatus: VerificationStatus;
}

/** 도구(Tool) 메타데이터 - LLM에 노출 */
export interface AgentToolDefinition {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>; // JSON Schema
}

/** Subagent 호출 입력 */
export interface SubagentInput {
  prompt: string;
  context?: {
    files?: string[];
    selection?: string;
  };
}

/** Subagent 호출 결과 */
export interface SubagentResult {
  result: string;
  attachments?: Array<{ type: string; data: unknown }>;
}

/** 사용자 메시지 전송 요청 */
export interface SendMessageRequest {
  sessionId: string;
  content: string;
  attachments?: unknown[];
}

/** 에이전트 작업 요청 (runTask) */
export interface AgentTaskRequest {
  type: string;
  prompt: string;
  context?: Record<string, unknown>;
  options?: Record<string, unknown>;
}

/** 에이전트 작업 결과 */
export interface AgentTaskResult {
  success: boolean;
  turnId?: string;
  error?: string;
}

/** 턴 상태 업데이트 요청 (PATCH) */
export interface UpdateTurnRequest {
  status?: TurnStatus;
  userMessageId?: string;
  assistantMessageId?: string;
  finishedAt?: string;
  error?: string;
}
