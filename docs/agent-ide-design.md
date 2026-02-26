# Agent형 IDE 설계 문서

Eclipse Theia IDE(theia-blueprint) 기반 **Agent형 IDE** 발전을 위한 아키텍처·에이전트 구조·데이터 모델·API 명세.

---

## 1. 설계 개요

### 1.1 목표

- Cursor/Claude Code 유사 **채팅 기반 Agent형 IDE** 구현
- 반복적인 agent 수정·검증을 통한 소스 생성/수정
- **Subagent**, **Skills**, **Command** 유사 기능 구현

### 1.2 범위

| 항목 | 범위 |
|------|------|
| 프론트엔드 | Theia 확장(브라우저/Electron), 기존 `@theia/ai-chat-ui` 확장·래핑 |
| 백엔드 | Node 기반 에이전트 오케스트레이션, 로컬 Subagent/Skills/Command 실행 |
| 통합 | 기존 `@theia/ai-chat`, `@theia/ai-ide`, `@theia/ai-mcp` 등과의 확장·연동 |

### 1.3 주요 가정

- **가정 1**: LLM 호출은 기존 `@theia/ai-core` / `@theia/ai-ide` 제공 채널을 재사용하며, “에이전트 오케스트레이터”는 그 위에 도메인 로직(턴 관리, 서브에이전트/스킬/커맨드 라우팅)만 담당한다.
- **가정 2**: Subagent는 동일 프로세스 내 전용 서비스로 먼저 구현하고, 필요 시 별도 워커/프로세스 분리는 후속 단계로 둔다.
- **가정 3**: Skills/Command 메타데이터는 워크스페이스 `.cursor` 또는 설정 디렉터리 기반으로 로드하며, Theia 확장 `contribution` 패턴으로 등록한다.

---

## 2. 아키텍처

### 2.1 전체 시스템 구성도

```mermaid
flowchart TB
    subgraph Frontend["프론트엔드 (Theia 확장)"]
        ChatUI["Chat UI\n(ai-chat-ui 확장/래핑)"]
        AgentOrchestratorClient["AgentOrchestratorClient\n(새 확장)"]
        CommandPalette["Command Palette\n+ Agent Commands"]
    end

    subgraph Backend["백엔드 (Node)"]
        AgentOrchestrator["AgentOrchestratorService\n(턴·라우팅·상태)"]
        MainAgent["MainAgentRunner\n(LLM + 도구 호출)"]
        SubagentRegistry["SubagentRegistry\n(등록/실행)"]
        SkillRegistry["SkillRegistry\n(등록/조회/실행)"]
        CommandRegistry["AgentCommandRegistry\n(등록/실행)"]
    end

    subgraph Existing["기존 @theia/ai-*"]
        AIChat["@theia/ai-chat\n(세션/메시지)"]
        AIIDE["@theia/ai-ide\n(도구/LLM)"]
        AIMCP["@theia/ai-mcp\n(MCP 도구)"]
    end

    ChatUI <--> AgentOrchestratorClient
    AgentOrchestratorClient <-->|"JSON-RPC / REST"| AgentOrchestrator
    CommandPalette --> AgentOrchestratorClient

    AgentOrchestrator --> MainAgent
    AgentOrchestrator --> SubagentRegistry
    AgentOrchestrator --> SkillRegistry
    AgentOrchestrator --> CommandRegistry
    MainAgent --> AIChat
    MainAgent --> AIIDE
    AIIDE --> AIMCP
```

- **프론트**: 기존 Chat UI를 확장해 “에이전트 턴”을 표시하고, `AgentOrchestratorClient`가 백엔드 오케스트레이터와 통신.
- **백엔드**: `AgentOrchestratorService`가 채팅 턴을 받아 메인 에이전트 실행, 필요 시 Subagent/Skill/Command로 분기.
- **기존 패키지**: `@theia/ai-chat`(세션/메시지), `@theia/ai-ide`(도구·LLM), `@theia/ai-mcp`(MCP)는 확장·래핑하여 재사용.

### 2.2 Chat ↔ Agent 오케스트레이터 ↔ Subagent/Skills/Command 계층

```mermaid
flowchart LR
    subgraph L1["L1: 채팅"]
        User["사용자"]
        ChatSession["ChatSession\n(ai-chat)"]
    end

    subgraph L2["L2: 오케스트레이터"]
        Orchestrator["AgentOrchestratorService"]
        TurnManager["TurnManager"]
    end

    subgraph L3["L3: 실행체"]
        Main["MainAgent"]
        Sub["Subagent"]
        Skill["Skill"]
        Cmd["Command"]
    end

    User --> ChatSession
    ChatSession --> Orchestrator
    Orchestrator --> TurnManager
    TurnManager --> Main
    TurnManager --> Sub
    TurnManager --> Skill
    TurnManager --> Cmd
```

- **L1**: 사용자 입력 → 기존 `@theia/ai-chat` 세션/메시지와 연동(또는 확장 메시지 타입).
- **L2**: `AgentOrchestratorService`가 턴 단위로 요청을 받고, 의도 분류 후 L3 중 하나로 라우팅.
- **L3**: 메인 에이전트(코드 생성/수정/검증), Subagent(전문 에이전트), Skill(재사용 가능 단위 작업), Command(사용자/에이전트 호출 가능 명령).

### 2.3 기존 @theia/ai-* 패키지와의 통합 포인트

| 패키지 | 통합 방식 | 확장·래핑 포인트 |
|--------|-----------|-------------------|
| `@theia/ai-chat` | 세션·메시지 모델 재사용 | 채팅 “턴”을 에이전트 턴과 매핑; `AiChatService`(또는 동일 이름의 서비스)를 래핑해 오케스트레이터가 턴 생성/완료 시 콜백 등록. |
| `@theia/ai-chat-ui` | UI 유지, 에이전트 턴/스트리밍 표시 확장 | 턴 상태(진행 중/서브에이전트 호출/스킬 실행/완료)를 표시하는 위젯·컴포넌트 추가; 스트리밍은 기존 스트림 API에 “에이전트 이벤트” 채널 병합. |
| `@theia/ai-ide` | LLM·도구 호출의 진입점 | 코드 생성/수정/검증 요청을 `ai-ide`가 제공하는 도구 호출 API로 위임; 오케스트레이터는 “도구” 목록에 Subagent/Skill/Command를 추가해 노출. |
| `@theia/ai-mcp` | MCP를 도구로 노출 | MCP 도구를 에이전트가 쓸 수 있는 도구 집합에 포함; `AgentOrchestratorService`가 `ai-mcp` 클라이언트를 보유하고, 메인 에이전트 실행 시 도구 목록에 주입. |
| `@theia/ai-core` | LLM 어댑터·설정 | 모델 선택·API 키 등은 기존 설정 유지; 오케스트레이터는 “어떤 모델로 턴을 실행할지”만 지정. |

- **구체적 모듈 제안**
  - **프론트**: `theia-extensions/agent-ide/src/browser/agent-orchestrator-client.ts`, `agent-chat-contribution.ts`(기존 채팅에 턴/에이전트 이벤트 연동).
  - **백엔드**: `theia-extensions/agent-ide/src/node/agent-orchestrator-service.ts`, `agent-orchestrator-backend-module.ts`.
  - **공통**: `theia-extensions/agent-ide/src/common/agent-protocol.ts`(턴/메시지/실행 결과 타입 정의).

---

## 3. 에이전트 구조 설계

### 3.1 메인 에이전트와 Subagent 호출 규칙

- **메인 에이전트**: 채팅 주체. 사용자 메시지 → 턴 생성 → LLM 호출(기존 ai-ide/ai-chat 경로) + 도구 호출(파일 편집, 터미널, **Subagent**, **Skill**, **Command**).
- **Subagent 호출 규칙**
  - **트리거 조건**: LLM이 “도구”로 `subagent.invoke`를 선택했을 때, 또는 사용자 입력이 슬래시 커맨드(예: `/record`)일 때 해당 슬래시에 매핑된 Subagent로 라우팅.
  - **입력**: `{ subagentId: string, prompt: string, context?: { files?: string[], selection?: string } }`.
  - **출력**: `{ result: string, attachments?: Array<{ type: string, data: unknown }> }`.
  - **타임아웃**: 설정 가능(예: 기본 120초); 초과 시 `AgentTimeoutError` 반환하고 턴을 실패로 마킹.

- **구현 시 참고 모듈**
  - `SubagentRegistry` (백엔드): `register(id, handler)`, `invoke(id, input)`.
  - `SubagentRunner` (백엔드): 단일 Subagent 실행, 타임아웃·로그 담당.

### 3.2 Skills: 정의·등록·조회·실행

- **정의 방식**
  - **설명**: 자연어 설명(예: “프로젝트 규칙/컨벤션을 반영한 코딩 가이드 제공”).
  - **입력**: 이름·타입·선택 여부가 있는 스키마(JSON Schema 또는 간단한 `{ name, type, required? }[]`).
  - **출력**: 텍스트 또는 구조화된 객체(예: `{ summary: string, steps?: string[] }`).

- **등록**: 워크스페이스 `.cursor/skills/*.md`(SKILL.md) 또는 확장에서 `SkillContribution`으로 등록.
- **조회**: `SkillRegistry.list()` → 메타데이터 목록; `SkillRegistry.get(id)` → 정의 + 실행 함수 참조.
- **실행 흐름**: 오케스트레이터 또는 메인 에이전트가 “skill 실행” 도구를 호출 → `SkillRegistry.execute(skillId, input)` → 결과를 턴 컨텍스트에 반영.

- **구현 시 참고**
  - 인터페이스: `SkillDefinition { id, name, description, inputSchema?, outputDescription? }`, `SkillExecutor.execute(skillId, input): Promise<SkillResult>`.
  - 모듈: `SkillRegistry`, `SkillContribution`(Theia Contribution), `SkillLoader`(파일/디렉터리 스캔).

### 3.3 Command: 사용자/에이전트 호출 가능 명령

- **정의**: 명령 ID, 라벨, 설명, 파라미터(선택), 실행 함수.
- **사용자 호출**: Command Palette 또는 채팅에서 `/commandId` 형태로 호출.
- **에이전트 호출**: LLM이 “도구”로 `command.execute`를 선택해 실행.

- **채팅과의 연동**
  - 슬래시 커맨드 파싱: 사용자 메시지가 `/record` 등으로 시작하면 `AgentCommandRegistry`에서 해당 명령을 찾아 실행하고, 필요 시 해당 Command에 매핑된 Subagent를 실행(예: `/record` → change-recorder Subagent).
  - 명령 결과(텍스트/다이얼로그)를 채팅 턴의 “보조 메시지”로 표시.

- **구현 시 참고**
  - `AgentCommandRegistry`: `register(command: AgentCommand)`, `execute(commandId, args?)`, `getBySlashName(slashName)`.
  - `AgentCommand`: `id`, `slashName?`, `label`, `description`, `run(context): Promise<CommandResult>`.
  - Theia `CommandContribution`과 연동해 Command Palette에 노출.

---

## 4. 데이터 모델

### 4.1 ER 개요

```mermaid
erDiagram
    ChatSession ||--o{ Message : contains
    ChatSession ||--o{ Turn : has
    Turn ||--o{ AgentExecutionRecord : produces
    Turn ||--|| Message : "assistant message"
    SkillDefinition }o--o{ SkillContribution : "registered by"
    AgentCommand }o--o{ CommandContribution : "registered by"

    ChatSession {
        string id
        string workspaceRoot
        datetime createdAt
        string modelId
    }

    Message {
        string id
        string sessionId
        string role
        string content
        datetime timestamp
    }

    Turn {
        string id
        string sessionId
        string userMessageId
        string assistantMessageId
        string status
        datetime startedAt
        datetime finishedAt
    }

    AgentExecutionRecord {
        string id
        string turnId
        string type
        string subagentId
        json input
        json output
        string verificationStatus
    }

    SkillDefinition {
        string id
        string name
        string description
        json inputSchema
    }

    AgentCommand {
        string id
        string slashName
        string label
        string description
    }
```

### 4.2 채팅 세션·메시지·턴

- **ChatSession**: 기존 `@theia/ai-chat` 세션과 1:1 매핑하거나 확장. `id`, `workspaceRoot`, `createdAt`, `modelId` 등.
- **Message**: `id`, `sessionId`, `role` (user | assistant | system), `content`, `timestamp`. 기존 채팅 메시지 모델 확장.
- **Turn**: 한 번의 “사용자 메시지 → 에이전트 응답” 단위. `id`, `sessionId`, `userMessageId`, `assistantMessageId`, `status` (pending | running | completed | failed), `startedAt`, `finishedAt`.

### 4.3 에이전트 실행 기록

- **AgentExecutionRecord**: 턴 내에서 발생한 “수정 제안, 적용 결과, 검증 결과” 등을 저장.
  - 필드: `id`, `turnId`, `type` (e.g. `code_edit` | `subagent_call` | `skill_run` | `command_run`), `subagentId`(해당 시), `input`, `output`(JSON), `verificationStatus` (none | success | failure).

### 4.4 Skill / Command 메타데이터 스키마

- **Skill 메타데이터** (파일 또는 Contribution):
  - `id`: string (고유)
  - `name`: string
  - `description`: string
  - `inputSchema`: JSON Schema 또는 `{ name, type, required? }[]`
  - `outputDescription`: string (선택)

- **Command 메타데이터**:
  - `id`: string (Theia Command id와 동일 권장, 예: `agent-ide:record`)
  - `slashName`: string (예: `record`)
  - `label`: string
  - `description`: string
  - `argsSchema?`: optional (파라미터가 있을 경우)

---

## 5. API 명세 (주요 인터페이스)

### 5.1 채팅 메시지 송수신·스트리밍

- **의도**: 기존 `@theia/ai-chat` API를 확장하거나, 오케스트레이터가 “에이전트 턴”을 붙여서 스트리밍.

| 구분 | 인터페이스/메서드 | 설명 |
|------|-------------------|------|
| 메시지 전송 | `AgentOrchestratorClient.sendMessage(sessionId, content): Promise<Turn>` | 사용자 메시지를 보내고 턴을 생성; 턴 ID 반환. |
| 스트리밍 | `AgentOrchestratorClient.onTurnStream(turnId): Event<StreamChunk>` | 턴별 스트리밍 이벤트. `StreamChunk`: `{ type: 'text' \| 'tool_call' \| 'turn_done', data }`. |
| 백엔드 | `AgentOrchestratorService.handleUserMessage(sessionId, message): Promise<Turn>` | 턴 생성 후 메인 에이전트 실행, 스트림 브로드캐스트. |

### 5.2 에이전트 작업 요청·상태 조회

| 구분 | 인터페이스/메서드 | 설명 |
|------|-------------------|------|
| 작업 요청 | `AgentOrchestratorService.runTask(request: AgentTaskRequest): Promise<AgentTaskResult>` | 코드 생성/수정/검증 등. `AgentTaskRequest`: `{ type, prompt, context?, options? }`. |
| 상태 조회 | `AgentOrchestratorClient.getTurnStatus(turnId): Promise<TurnStatus>` | `TurnStatus`: `pending \| running \| completed \| failed`, `currentStep?`, `error?`. |
| 기록 조회 | `AgentOrchestratorClient.getExecutionRecords(turnId): Promise<AgentExecutionRecord[]>` | 해당 턴의 실행 기록 목록. |

### 5.3 Subagent 실행

| 구분 | 인터페이스/메서드 | 설명 |
|------|-------------------|------|
| 등록 | `SubagentRegistry.register(id, handler: SubagentHandler)` | `SubagentHandler.invoke(input): Promise<SubagentResult>`. |
| 실행 | `SubagentRegistry.invoke(subagentId, input, options?: { timeoutMs? }): Promise<SubagentResult>` | 타임아웃 옵션 지원. |
| 목록 | `SubagentRegistry.list(): Promise<SubagentMeta[]>` | `SubagentMeta`: `id`, `name`, `description`. |

### 5.4 Skill 등록·실행

| 구분 | 인터페이스/메서드 | 설명 |
|------|-------------------|------|
| 등록 | `SkillRegistry.register(definition: SkillDefinition, executor: SkillExecutor)` | Contribution 또는 파일 로더에서 호출. |
| 목록 | `SkillRegistry.list(): Promise<SkillDefinition[]>` | |
| 실행 | `SkillRegistry.execute(skillId, input: Record<string, unknown>): Promise<SkillResult>` | |

### 5.5 Command 등록·실행

| 구분 | 인터페이스/메서드 | 설명 |
|------|-------------------|------|
| 등록 | `AgentCommandRegistry.register(command: AgentCommand)` | Theia `CommandContribution`과 연동 가능. |
| 슬래시 파싱 | `AgentCommandRegistry.getBySlashName(slashName): AgentCommand \| undefined` | `/record` → change-recorder 연동. |
| 실행 | `AgentCommandRegistry.execute(commandId, args?, context?): Promise<CommandResult>` | 사용자/에이전트 호출 공통. |

### 5.6 MCP 연동 포인트

- **위치**: `@theia/ai-mcp`가 제공하는 MCP 클라이언트/도구 목록을, 메인 에이전트가 호출할 수 있는 “도구” 집합에 포함.
- **방식**: `AgentOrchestratorService`가 `AiMcpClient`(또는 해당 패키지의 공개 인터페이스)를 주입받아, 턴 실행 시 `getTools()` 같은 API로 도구 목록을 가져와 LLM에 전달; 도구 호출 시 MCP 호출을 그대로 전달.
- **인터페이스(가정)**: `getTools(): Promise<McpTool[]>`, `callTool(toolName, args): Promise<McpToolResult>`. 실제 메서드명은 `@theia/ai-mcp` 공개 API에 맞춰 조정.

---

## 6. 요청/응답 예시 (JSON)

### 6.1 채팅 메시지 전송

**요청** (프론트 → 오케스트레이터):

```json
{
  "sessionId": "sess-001",
  "content": "로그인 검증 로직 추가해줘",
  "attachments": []
}
```

**응답** (턴 생성 직후):

```json
{
  "turnId": "turn-001",
  "status": "running",
  "startedAt": "2026-02-26T10:00:00Z"
}
```

### 6.2 스트리밍 이벤트 (예)

```json
{ "type": "text", "data": { "delta": "로그인 검증을 위해 " } }
{ "type": "tool_call", "data": { "name": "edit_file", "args": { "path": "src/auth.ts" } } }
{ "type": "text", "data": { "delta": "다음과 같이 수정했습니다." } }
{ "type": "turn_done", "data": { "turnId": "turn-001", "status": "completed" } }
```

### 6.3 Subagent 실행

**요청**:

```json
{
  "subagentId": "change-recorder",
  "input": {
    "prompt": "오늘 변경사항 반영해서 change-log 업데이트해줘",
    "context": {}
  },
  "options": { "timeoutMs": 60000 }
}
```

**응답**:

```json
{
  "result": "Updated .cursor/change-log.md with 3 entries for 2026-02-26.",
  "attachments": []
}
```

### 6.4 에러 코드 (공통)

| 코드 | 의미 |
|------|------|
| `AGENT_TIMEOUT` | Subagent/작업 타임아웃 |
| `SKILL_NOT_FOUND` | skillId 미등록 |
| `COMMAND_NOT_FOUND` | commandId/slashName 미등록 |
| `TURN_NOT_FOUND` | turnId 없음 |
| `SESSION_NOT_FOUND` | sessionId 없음 |

---

## 7. 미결정·가정·다음 단계

- **미결정**
  - 스트리밍 전송 방식: WebSocket vs JSON-RPC 알림 vs 기존 ai-chat 스트림 확장 중 선택 필요.
  - Subagent를 별도 프로세스(worker)로 둘지, 동일 프로세스 내에서만 둘지(현재 설계는 동일 프로세스 가정).

- **가정**
  - Theia 1.68.2 기준으로 `@theia/ai-chat`, `@theia/ai-ide`, `@theia/ai-mcp`의 공개 API가 위와 같이 “세션/메시지”, “도구/LLM”, “MCP 도구”를 제공한다고 가정. 실제 패키지 소스 확인 후 메서드명·타입을 조정 필요.
  - Skills/Command 메타데이터 저장소는 먼저 메모리·파일 기반으로 하고, 추후 DB/설정 서버 연동은 선택.

- **다음 단계**
  1. `@theia/ai-chat`, `@theia/ai-ide` 공개 인터페이스 확인 후 `AgentOrchestratorService`와의 연동 시그니처 확정.
  2. `theia-extensions/agent-ide` 스켈레톤 생성: `common`, `browser`, `node` 모듈 및 `agent-protocol.ts` 타입 정의.
  3. SubagentRegistry + change-recorder용 Subagent 하나 구현하여 `/record` → change-recorder 흐름 검증.
  4. SkillRegistry + 파일 기반 Skill 로더(.cursor/skills) 및 AgentCommandRegistry + 슬래시 커맨드 파싱 구현.

---

*문서 버전: 1.0 | 작성일: 2026-02-26*
