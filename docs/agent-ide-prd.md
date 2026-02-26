# Agent형 IDE 제품 기획서

Eclipse Theia IDE(theia-blueprint)를 Cursor/Claude Code 수준의 **chat 기반 Agent형 IDE**로 발전시키기 위한 제품 요구사항·유저스토리·백로그 문서입니다.  
Design 단계에서 아키텍처·API·데이터모델 설계 시 이 문서를 참고합니다.

---

## 1. PRD (제품 요구사항 문서)

### 1.1 비전

**“오픈·확장 가능한 Agent형 IDE”**  
개발자가 채팅으로 작업을 설명하면, 에이전트가 반복적으로 코드를 생성·수정·검증하고, 필요 시 서브에이전트·스킬·커맨드를 활용해 복합 작업을 수행하는 IDE를 제공한다.

### 1.2 목표 사용자

| 구분 | 설명 |
|------|------|
| **1차** | Eclipse Theia 기반 제품을 쓰는 기업·팀 (온프레미스·브라우저·Electron) |
| **2차** | Cursor/Claude Code 경험을 기대하되, 오픈소스·자체 LLM·MCP 연동이 필요한 개발자 |
| **3차** | AI 에이전트 동작을 커스터마이즈하고 스킬/커맨드를 추가하려는 확장 개발자 |

### 1.3 핵심 가치 제안

- **Chat 기반 에이전트**: 자연어로 요청 → 코드 생성/수정/검증까지 한 흐름에서 처리
- **반복 수정·검증 루프**: 에이전트가 수정 후 검증(빌드·테스트·린트 등)을 반복해 품질 확보
- **Subagent·Skills·Command**: 복잡한 작업을 전문화된 서브에이전트·스킬·커맨드로 분해
- **기존 Theia 생태계 활용**: @theia/ai-* 패키지(chat, MCP, codex, editor, terminal 등) 위에 Agent 레이어 구축
- **데스크톱·브라우저·Electron**: 동일 제품이 여러 배포 형태 지원

### 1.4 Agent형 IDE 핵심 기능

| 기능 | 설명 | Design 시 고려사항 |
|------|------|---------------------|
| **Chat형 에이전트** | 사용자 입력 → LLM 호출 → 도구(tool) 호출(파일 읽기/쓰기, 터미널, 검색 등) → 응답/수정 반환 | 에이전트 ↔ Chat UI, 에이전트 ↔ Tool 런타임 API |
| **반복 수정/검증 루프** | 코드 수정 후 자동으로 빌드/테스트/린트 실행, 실패 시 재시도 또는 사용자 확인 | 루프 제어 상태머신, 검증 결과 → 에이전트 컨텍스트 피드백 |
| **Subagent** | 상위 에이전트가 특정 하위 작업을 전담 에이전트에게 위임(예: 검색·리팩터·테스트 작성) | Subagent 타입·입력/출력 규약, 라이프사이클·취소 |
| **Skills** | 재사용 가능한 “할 수 있는 것” 정의(문서·규칙·프롬프트). 에이전트가 스킬을 선택해 호출 | 스킬 레지스트리, 스킬 메타데이터·입력 스키마 |
| **Command** | 사용자/에이전트가 트리거할 수 있는 고정 동작(예: /record, /refactor). 스킬·스크립트와 연동 가능 | 커맨드 ID·파라미터, Theia Command 연동 |
| **코드 생성/수정/검증** | 에이전트가 워크스페이스 파일 읽기·편집·생성, 터미널 실행, 검색·diff 적용 | 기존 Editor/FS/Terminal API와의 통합, 적용 전/후 diff·승인 UX |

### 1.5 Cursor / Claude Code와의 정렬·차별점

| 항목 | 정렬할 부분 | 차별점(우리 제품) |
|------|-------------|-------------------|
| **UX** | 채팅 패널, 인라인 수정 제안, 적용/거절, 터미널·에디터 컨텍스트 | Theia UI/키맵/테마와의 일관성, 브라우저·Electron 동시 지원 |
| **에이전트 모델** | 한 대화에서 멀티턴·도구 호출·코드 블록 적용 | 오픈/확장 가능한 에이전트 런타임, 서브에이전트·스킬 명시 설계 |
| **도구** | 파일, 검색, 터미널, MCP | Theia 기반 FileSystem, Search, Terminal, **MCP(@theia/ai-mcp)** 재사용 |
| **확장성** | 플러그인/익스텐션 | Theia 익스텐션 + 스킬/커맨드로 에이전트 동작 확장 |
| **배포** | 데스크톱 앱 | 온프레미스·브라우저·Electron, 자체 LLM·MCP 서버 연동 용이 |

---

## 2. 요구사항 목록

### 2.1 기능 요구사항

| ID | 요구사항 | 우선순위 | 비고 |
|----|----------|----------|------|
| **F-01** | 사용자가 채팅 UI에서 메시지를 입력하고 에이전트 응답을 받을 수 있다 | P0 | 기존 @theia/ai-chat, ai-chat-ui 활용·확장 |
| **F-02** | 에이전트가 워크스페이스 파일 읽기·쓰기·생성·수정을 도구 호출로 수행할 수 있다 | P0 | Editor/FS API 연동 |
| **F-03** | 에이전트가 터미널 명령 실행·결과 수집을 도구로 수행할 수 있다 | P0 | @theia/ai-terminal·Terminal API 연동 |
| **F-04** | 에이전트가 코드 수정 제안을 인라인/블록으로 보여주고, 사용자가 적용/거절할 수 있다 | P0 | ai-editor·Bulk Edit 연동 |
| **F-05** | 수정 적용 후 자동으로 검증(빌드/테스트/린트 등)을 실행하고, 결과를 에이전트 컨텍스트에 반영할 수 있다(반복 루프) | P0 | Task/Test 연동, 루프 제어 |
| **F-06** | 상위 에이전트가 특정 작업을 서브에이전트에게 위임하고, 결과를 받아 대화에 반영할 수 있다 | P1 | Subagent 타입·입출력·라이프사이클 |
| **F-07** | 스킬(Skill)을 등록·조회할 수 있고, 에이전트가 스킬을 선택해 실행할 수 있다 | P1 | 스킬 레지스트리·메타데이터 |
| **F-08** | 사용자/에이전트가 Command(예: /record, /refactor)를 실행할 수 있고, Command가 스킬·스크립트와 연동될 수 있다 | P1 | Theia Command + 파라미터 |
| **F-09** | MCP(Model Context Protocol) 서버/도구를 에이전트에서 사용할 수 있다 | P1 | @theia/ai-mcp, ai-mcp-server 연동 |
| **F-10** | 검색(파일/텍스트)·심볼 검색 등이 에이전트 도구로 노출된다 | P1 | Search in Workspace 등 |
| **F-11** | 대화·에이전트 실행 이력 조회·재개가 가능하다(선택) | P2 | @theia/ai-history 연동 |

### 2.2 비기능 요구사항

| ID | 요구사항 | 우선순위 | 비고 |
|----|----------|----------|------|
| **NF-01** | 에이전트·서브에이전트·스킬·커맨드는 Theia 익스텐션으로 추가·교체 가능하다(확장성) | P0 | DI·기여 포인트 설계 |
| **NF-02** | LLM API 키·MCP 설정 등 민감 정보는 안전하게 저장·주입된다(보안) | P0 | 환경변수·Secure Storage |
| **NF-03** | 에이전트 실행 중 취소·타임아웃이 가능하다(성능·UX) | P1 | 취소 토큰·타임아웃 정책 |
| **NF-04** | 동시에 여러 에이전트 세션(탭/채널)을 지원할 수 있다(선택) | P2 | 세션 격리·리소스 제한 |
| **NF-05** | 데스크톱(Electron)·브라우저 동일 기능 범위를 유지할 수 있다 | P1 | 플랫폼 차이 최소화 |

---

## 3. 유저 스토리 (핵심 시나리오)

| # | 유저 스토리 | 수용 기준(AC) |
|---|-------------|----------------|
| **US-01** | **개발자로서** 새 기능 구현을 채팅으로 요청했을 때, **에이전트가 관련 파일을 찾아 코드를 생성·수정하고**, 나는 제안을 적용/거절하고 싶다. **그래서** 빠르게 보일러플레이트를 만들고 나만 수정할 부분에 집중할 수 있다. | 채팅 입력 → 에이전트가 파일 읽기/쓰기 도구 사용 → 인라인/블록 제안 표시 → 적용/거절 버튼 동작 |
| **US-02** | **개발자로서** “이 함수 리팩터해줘”라고 했을 때, **에이전트가 수정 후 테스트를 실행하고**, 실패하면 재시도하거나 나에게 알려주길 원한다. **그래서** 한 번에 안전한 리팩터링이 완료되길 바란다. | 수정 적용 → 자동 테스트 실행 → 실패 시 에이전트에 결과 전달 → 재시도 또는 사용자 알림 |
| **US-03** | **개발자로서** 복잡한 작업(예: “API 명세서 보고 백엔드와 프론트 둘 다 구현해줘”)을 요청했을 때, **에이전트가 API 설계·백엔드·프론트를 서브에이전트로 나눠 실행**하고, 결과를 하나로 합쳐 보여주길 원한다. **그래서** 큰 단위 작업도 한 대화에서 끝낼 수 있다. | 상위 에이전트가 서브에이전트 호출 → 서브에이전트별 결과 수집 → 상위가 요약·파일 수정 제안 |
| **US-04** | **개발자로서** “우리 팀 코딩 컨벤션대로 수정해줘”라고 했을 때, **에이전트가 등록된 스킬(팀 컨벤션 스킬)을 참고**해 수정하길 원한다. **그래서** 스타일이 통일된 수정을 받을 수 있다. | 스킬 레지스트리에서 “팀 컨벤션” 스킬 조회 → 에이전트가 스킬 내용을 컨텍스트에 포함 후 수정 제안 |
| **US-05** | **개발자로서** `/record` 같은 커맨드를 입력했을 때, **변경 기록이 자동으로 정리·저장**되길 원한다. **그래서** PR 전에 변경 이력을 빠르게 남길 수 있다. | /record 실행 → Command 핸들러가 스킬/스크립트 호출 → 변경 로그 생성·저장 |
| **US-06** | **개발자로서** MCP로 연동된 DB·API 도구를, **채팅에서 “스키마 보여줘”처럼** 요청했을 때 에이전트가 호출해 결과를 보여주길 원한다. **그래서** IDE 안에서 외부 도구를 자연어로 쓸 수 있다. | MCP 도구 등록 → 채팅에서 자연어 요청 → 에이전트가 해당 MCP 도구 호출 → 응답 표시 |
| **US-07** | **개발자로서** 에이전트가 제안한 수정이 마음에 안 들면 **“이 부분만 빼고 적용해줘”**처럼 부분 적용을 요청하고 싶다. **그래서** 제안을 골라서만 반영할 수 있다. | 사용자가 블록/라인 단위로 적용/거절 또는 부분 수정 지시 → 에이전트가 해당 부분만 반영해 재제안 |
| **US-08** | **개발자로서** 에이전트가 긴 작업을 하는 동안 **진행 상황(어떤 도구를 쓰는지, 어떤 파일을 수정 중인지)**을 보고, 필요하면 **중단**하고 싶다. **그래서** 제어감을 유지할 수 있다. | 도구 호출·파일 수정 진행 상태 표시(스트리밍 또는 단계별) + 취소 버튼 동작 |
| **US-09** | **확장 개발자로서** 우리 팀 전용 스킬(문서·규칙)을 패키지로 추가하고, **에이전트가 그 스킬을 선택해 쓰도록** 하고 싶다. **그래서** 도메인별 에이전트 동작을 커스터마이즈할 수 있다. | 익스텐션에서 스킬 기여 → 레지스트리에 등록 → 에이전트가 스킬 메타데이터로 선택·실행 |
| **US-10** | **개발자로서** 브라우저에서든 Electron에서든 **동일한 채팅·에이전트 경험**을 쓰고 싶다. **그래서** 환경을 바꿔도 워크플로가 같다. | 브라우저/Electron 앱에서 동일한 Chat UI·에이전트 도구·Command 노출 |

---

## 4. 백로그 (우선순위·에픽/스토리)

### 4.1 MVP 범위 (Phase 1)

**목표**: Chat 기반 단일 에이전트 + 코드 생성/수정 + 간단한 검증 루프까지 동작.

| ID | 에픽/스토리 | 내용 | Design 시 강조사항 |
|----|-------------|------|---------------------|
| **E1** | **Chat형 에이전트 코어** | 기존 ai-chat/ai-chat-ui 위에 “에이전트 런타임” 레이어: 사용자 메시지 → LLM + 도구 호출 루프 → 응답/코드 블록 반환 | 에이전트 세션 API, 도구(Tool) 인터페이스·등록 방식 |
| **E2** | **에이전트 도구: 파일·터미널** | 파일 읽기/쓰기/생성, 터미널 실행·출력 수집 도구 구현 및 에이전트에 바인딩 | Tool 입력/출력 스키마, Editor/FS/Terminal 백엔드 호출 경로 |
| **E3** | **인라인 수정 제안·적용** | 에이전트 제안을 에디터에 diff/블록으로 표시, 적용/거절 UX | Bulk Edit·에디터 API, 적용 전/후 상태 관리 |
| **E4** | **단순 검증 루프** | “수정 적용 후 사용자 설정한 명령(빌드/테스트) 실행 → 실패 시 에이전트에 결과 전달” 1회 루프 | 검증 실행자 API, 결과 포맷(에이전트 프롬프트에 넣을 형태) |
| **E5** | **에이전트 취소·타임아웃** | 실행 중 취소 버튼·타임아웃 정책 적용 | 취소 토큰 전파, 타임아웃 설정 위치 |

### 4.2 Phase 2 (Subagent·Skills·Command)

| ID | 에픽/스토리 | 내용 | Design 시 강조사항 |
|----|-------------|------|---------------------|
| **E6** | **Subagent** | 상위 에이전트가 하위 작업을 서브에이전트에 위임, 결과 수집·병합 | Subagent 타입 정의, 입출력 규약, 라이프사이클·취소 연동 |
| **E7** | **Skills** | 스킬 등록·조회·에이전트에 의한 선택/실행 | 스킬 레지스트리 API, 스킬 메타데이터(이름·설명·입력 스키마)·컨텍스트 주입 방식 |
| **E8** | **Command** | /command 형태 트리거, Theia Command와 연동, 스킬/스크립트 호출 가능 | Command ID·파라미터 파싱, 에이전트/스킬 호출 경로 |
| **E9** | **MCP 연동 강화** | 에이전트가 MCP 도구를 도구 목록에서 사용 | ai-mcp·ai-mcp-server와 에이전트 도구 레이어 통합 API |

### 4.3 Phase 3 (고도화)

| ID | 에픽/스토리 | 내용 | Design 시 강조사항 |
|----|-------------|------|---------------------|
| **E10** | **반복 검증 루프 고도화** | 자동 재시도·최대 반복 횟수·사용자 확인 단계 | 루프 상태머신, 정책 설정 |
| **E11** | **이력·재개** | 대화·에이전트 실행 이력 저장·재개 | ai-history와 연동, 저장 포맷 |
| **E12** | **멀티 세션(선택)** | 여러 채팅/에이전트 세션 탭·리소스 격리 | 세션 ID·리소스 스코프 |

### 4.4 Design 단계에서 참고할 아키텍처·API 요구사항 요약

- **에이전트 런타임**: 세션 생성/종료, 메시지 추가, “도구 호출 루프”(LLM → 도구 호출 → 결과 반영 → 재호출)를 담당하는 코어 API.
- **도구(Tool) 계약**: 이름·설명·입력 스키마(JSON Schema 등)·실행 함수. 기존 Theia 서비스(Editor, FS, Terminal, Search, MCP)를 이 계약으로 래핑.
- **Subagent API**: 타입(또는 역할) 식별자, 입력 페이로드, 출력 페이로드, 타임아웃·취소.
- **스킬 API**: 등록/해제/조회, 메타데이터(이름·설명·입력 스키마), “실행” 시 컨텍스트(문서·규칙) 반환 방식.
- **Command 연동**: Theia `CommandRegistry` 등록, 채팅 입력 파싱(/cmd [args]), 에이전트/스킬 호출 시그니처.
- **검증 루프**: “검증 실행자” 인터페이스(실행·결과 포맷), 에이전트에 결과를 넘기는 포맷(에러/로그 요약 등).

---

## 5. 구현된 Agent 워크플로 요약 (2026-02-26 기준)

### 5.1 LangGraph 사용 여부

- **현재 구현은 LangGraph를 사용하지 않는다.**
- 에이전트 워크플로는 **Theia의 `@theia/ai-chat` / `@theia/ai-chat-ui` / `@theia/ai-core` 기반 ChatService + 프론트/백엔드 오케스트레이터(턴 관리)** 조합으로 구성되어 있다.
- 향후 LangGraph 등 외부 워크플로 엔진을 붙이더라도, **현재 `AgentOrchestratorService`/`AgentOrchestratorClient` 계층 뒤에 숨겨지는 형태**로 통합하는 것을 전제로 한다.

### 5.2 채팅 → 턴 생성/갱신 → LLM 실행 기본 흐름

| 단계 | 설명 | 주요 책임 | 코드 위치 |
|------|------|-----------|-----------|
| 1 | 사용자가 Chat 패널에서 메시지 입력 | 기존 Chat UI(`@theia/ai-chat-ui`)가 `ChatService.sendRequest` 호출 | `@theia/ai-chat` (외부 패키지) |
| 2 | `ChatService` 호출 래핑 및 턴 생성 | `AgentOrchestratorChatServiceWrapper`가 프론트 기본 `FrontendChatServiceImpl` 를 감싸고, `sendRequest` 시 백엔드에 턴 생성 요청 | `theia-extensions/agent-ide/src/browser/agent-orchestrator-chat-service-wrapper.ts` |
| 3 | 백엔드에서 턴 ID 생성·저장 | `AgentOrchestratorService.handleUserMessage`가 인메모리 `turnStore`에 `Turn` 레코드를 생성·저장 | `theia-extensions/agent-ide/src/node/agent-orchestrator-service.ts` |
| 4 | 프론트에서 기존 LLM/도구 실행 | `AgentOrchestratorChatServiceWrapper`가 내부 `FrontendChatServiceImpl.sendRequest`를 그대로 호출 → LLM + 도구 호출 루프는 기존 `@theia/ai-*` 구현을 그대로 사용 | `theia-extensions/agent-ide/src/browser/agent-orchestrator-chat-service-wrapper.ts` + 외부 패키지 |
| 5 | 요청/응답 완료 시 턴 상태 PATCH | `ChatRequestInvocation`의 `requestCompleted` / `responseCreated` / `responseCompleted` 이벤트에서 `AgentOrchestratorClient.updateTurn` 호출, 상태·메시지 ID·에러를 백엔드 턴에 반영 | `theia-extensions/agent-ide/src/browser/agent-orchestrator-chat-service-wrapper.ts`, `theia-extensions/agent-ide/src/browser/agent-orchestrator-client.ts` |
| 6 | 타임아웃 처리 | `agentIde.turnTimeoutMs` 설정 값을 읽어, 초과 시 프론트에서 `cancelRequest` 호출 및 턴 상태를 `failed` + `"Turn timeout"` 으로 PATCH | `theia-extensions/agent-ide/src/browser/agent-ide-preferences.ts`, `theia-extensions/agent-ide/src/browser/agent-orchestrator-chat-service-wrapper.ts` |
| 7 | 턴 상태/실행 기록 조회 | 필요 시 프론트에서 `getTurnStatus` / `getExecutionRecords` REST 호출; 현재 실행 기록은 `[]` 고정 | `theia-extensions/agent-ide/src/browser/agent-orchestrator-client.ts`, `theia-extensions/agent-ide/src/node/agent-orchestrator-service.ts` |

> **정리**: “사용자 입력 → 턴 생성/업데이트 → LLM + 도구 실행”까지의 1차 워크플로는 **기존 ChatService 위에 “턴 추적+타임아웃” 레이어를 얹은 구조**이며, 복잡한 그래프/상태머신은 아직 도입되지 않았다.

### 5.3 도구(Tool) 워크플로 (파일/터미널)

- 도구는 **Theia AI ToolProvider API**를 이용해 등록되며, 에이전트 런타임(LLM)이 선택해 호출할 수 있는 “도구 이름 + JSON 입력 스키마 + 핸들러” 형태를 따른다.
- 현재 구현된 기본 도구:

| 도구 ID | 역할 | 주요 기능 | 코드 위치 |
|--------|------|----------|-----------|
| `agent_ide_read_file` | 파일 읽기 | 워크스페이스 루트 기준 상대 경로의 파일을 읽어 문자열로 반환 | `ReadFileAgentTool` (`theia-extensions/agent-ide/src/browser/agent-ide-tools.ts`) |
| `agent_ide_write_file` | 파일 쓰기 | 파일 생성/덮어쓰기, 필요 시 부모 디렉터리 자동 생성 | `WriteFileAgentTool` (`theia-extensions/agent-ide/src/browser/agent-ide-tools.ts`) |
| `agent_ide_run_terminal_command` | 터미널 명령 실행 | IDE 내 통합 터미널을 열고 지정된 셸 명령 텍스트를 전송(실행은 사용자가 확인 가능) | `RunTerminalCommandAgentTool` (`theia-extensions/agent-ide/src/browser/agent-ide-tools.ts`) |

- 이러한 도구들은 `agent-orchestrator-frontend-module.ts`에서 `bindToolProvider(...)` 로 바인딩되며, Theia AI 런타임의 도구 목록에 자동 노출된다.

### 5.4 프론트/백엔드 모듈 및 바인딩 구조

- **프론트엔드 모듈**: `agent-ide` 확장의 브라우저 바인딩은 `agent-orchestrator-frontend-module.ts` 에서 정의한다.
  - `AgentOrchestratorClient` / `AgentOrchestratorChatServiceWrapper` 싱글톤 바인딩.
  - 기존 `ChatService`를 `rebind(ChatService).toService(AgentOrchestratorChatServiceWrapper)` 로 교체해, 모든 채팅 호출이 오케스트레이터 래퍼를 경유하도록 한다.
  - 위 5.3의 도구 3종을 ToolProvider로 등록.
  - `AgentIdeContribution` 을 Command/Menu/PreferenceContribution 으로 등록하여, “Apply All Changes”, “Revert All Changes”, “Apply and Run Verification” 명령을 노출한다.

- **백엔드 모듈**: `agent-orchestrator-backend-module.ts` 에서 다음을 바인딩한다.
  - `AgentOrchestratorService`: 턴 생성/업데이트·상태 조회·실행 기록 조회를 담당하는 인메모리 서비스.
  - `AgentOrchestratorEndpoint`: `/agent-orchestrator` REST 엔드포인트를 열어, 프론트의 `AgentOrchestratorClient` 요청을 수신.
  - `BackendApplicationContribution` 로 엔드포인트를 애플리케이션 라이프사이클에 연결.

### 5.5 분기 구조 및 향후 확장 포인트

- **현재 분기 구조**
  - 프론트에서는 **단일 메인 경로**만 사용: `ChatService.sendRequest` → LLM + 도구 호출; Subagent/Skill/Command 별도의 런타임 분기는 아직 구현되지 않았다.
  - 백엔드 `AgentOrchestratorService` 역시 턴 생성/상태 관리에 집중하며, `runTask` 는 `Not implemented` 로 자리만 잡아둔 상태.
- **향후 설계와의 연결**
  - 설계 문서(`docs/agent-ide-design.md`)에서 정의한 `MainAgent` / `SubagentRegistry` / `SkillRegistry` / `AgentCommandRegistry` 등은 **`AgentOrchestratorService.runTask` 및 관련 타입(`AgentTaskRequest`/`AgentTaskResult`) 뒤에 붙는 실행체**로 확장될 예정이다.
  - LangGraph 도입 시에도, **그래프 실행은 `runTask`/Subagent 레이어 내부에서만 알고**, 프론트/ChatService/도구 바인딩 구조는 그대로 유지하는 것을 원칙으로 한다.

---

*문서 버전: 1.1 | 작성일: 2026-02-26 | Design/구현 참조용*
