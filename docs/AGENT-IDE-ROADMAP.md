# Agent형 IDE 발전 로드맵

Eclipse Theia IDE(theia-blueprint)를 **Cursor/Claude Code 수준의 chat 기반 Agent형 IDE**로 발전시키기 위한 기획·설계 산출물 인덱스 및 구현 로드맵입니다.

---

## 산출물 목록

| 문서 | 설명 | 작성 |
|------|------|------|
| [agent-ide-prd.md](./agent-ide-prd.md) | PRD, 요구사항(F-01~F-11, NF-01~NF-05), 유저 스토리(US-01~US-10), 백로그(Phase 1~3) | Planner |
| [agent-ide-design.md](./agent-ide-design.md) | 아키텍처, 에이전트 구조(Subagent/Skills/Command), 데이터 모델, API 명세 | Design |

---

## 한 줄 요약

- **비전**: 오픈·확장 가능한 Agent형 IDE — 채팅으로 요청 → 에이전트가 반복 수정·검증·Subagent/Skills/Command로 코드 생성/수정.
- **현재 스택**: Theia 1.68.2, `@theia/ai-chat`, `@theia/ai-chat-ui`, `@theia/ai-ide`, `@theia/ai-mcp` 등 이미 포함.
- **추가할 레이어**: `AgentOrchestratorService`(백엔드) + `AgentOrchestratorClient`(프론트) + Subagent/Skill/Command 레지스트리.

---

## 구현 단계 (권장 순서)

### Phase 1 — MVP (Chat + 코드 생성/수정 + 단순 검증)

1. **에이전트 오케스트레이터 스켈레톤** ✅ (Phase 1.1 완료)
   - `theia-extensions/agent-ide` 생성: `common/agent-protocol.ts`, `node/agent-orchestrator-service.ts`, `browser/agent-orchestrator-client.ts`.
   - 백엔드 REST 엔드포인트: `AgentOrchestratorEndpoint` (`/agent-orchestrator/message`, `/turn/:turnId/status`, `/turn/:turnId/records`).
   - 브라우저/Electron 앱에 `theia-ide-agent-ide-ext` 의존성 추가. 확장 빌드(`tsc -b`) 검증 완료.
   - 다음: 기존 `@theia/ai-chat` sendRequest 연동 및 턴·메시지·도구 호출 시그니처 확정.

2. **Phase 1.2: ChatService 연동** ✅
   - 백엔드: 인메모리 턴 저장소, `updateTurn`, PATCH `/turn/:turnId` (status, userMessageId, assistantMessageId, finishedAt, error).
   - 프론트: `AgentOrchestratorClient.sendMessage` → POST 턴 생성 후 `ChatService.sendRequest(sessionId, { text })` 호출, `responseCompleted`/`responseCreated` 시 턴 PATCH로 매핑 반영.
   - 턴 ID ↔ requestId/responseId 매핑: requestCompleted/responseCreated에서 ID 저장, responseCompleted에서 status=completed|failed 반영.
   - 실제 채팅 실행은 프론트엔드 ChatService에서 수행; 오케스트레이터는 턴 생성·상태 추적만 담당.

3. **Phase 1.3: ai-chat-ui 전송 경로 연동** ✅
   - ChatService를 `AgentOrchestratorChatServiceWrapper`로 rebind. 기존 채팅 UI에서 전송 시 턴 생성 → `FrontendChatServiceImpl.sendRequest` 위임 → 응답 완료 시 PATCH로 턴 상태 반영.
   - 래퍼는 `createTurn` 후 `inner.sendRequest` 호출하여 이중 턴 생성/루프 방지.

4. **에이전트 도구: 파일·터미널** ✅ (Phase 1.4 완료)
   - `@theia/ai-core` ToolRequest·ToolProvider 사용. `agent-ide-tools.ts`: ReadFileAgentTool, WriteFileAgentTool, RunTerminalCommandAgentTool.
   - 파일 읽기/쓰기(워크스페이스 상대 경로), 터미널 명령 전송(confirmAlwaysAllow). ToolInvocationRegistry에 bindToolProvider로 등록 → 채팅 에이전트에서 사용 가능.

5. **인라인 수정 제안·적용** ✅
   - 커맨드: `Agent IDE: Apply All Changes in Chat`, `Agent IDE: Revert All Changes in Chat`. 활성 세션의 ChangeSet 요소에 대해 apply()/revert() 호출 (기존 ai-chat ChangeSet·에디터 연동 활용).

6. **단순 검증 루프** ✅
   - 커맨드: `Agent IDE: Apply Changes and Run Verification`. 적용 후 preference `agentIde.verificationTaskLabel`(예: build, test)으로 Task 실행, 실패 시 exit code와 함께 채팅에 메시지 전송 → 에이전트가 결과 참고 가능.

7. **취소·타임아웃** ✅
   - Preference `agentIde.turnTimeoutMs` (0=무제한). 턴 시작 후 해당 시간 초과 시 `cancelRequest` 호출 및 턴 상태를 failed로 PATCH. 기존 ChatService.cancelRequest 위임으로 취소 버튼 동작 유지.

### Phase 2 — Subagent · Skills · Command

8. **Subagent**: `SubagentRegistry` + 입출력 규약, `/record` → change-recorder 등 1개 Subagent로 검증.
9. **Skills**: `SkillRegistry`, `.cursor/skills` 또는 Contribution 기반 로드, 에이전트 도구로 노출.
10. **Command**: `AgentCommandRegistry`, 슬래시 파싱(`/record` 등), Theia Command 연동.
11. **MCP 강화**: `@theia/ai-mcp` 도구를 에이전트 도구 집합에 포함.

### Phase 3 — 고도화

12. **검증 루프 고도화**: 자동 재시도, 최대 반복 횟수, 사용자 확인 단계.
13. **이력·재개**: `@theia/ai-history` 연동, 대화·실행 이력 저장/재개.
14. **멀티 세션(선택)**: 여러 채팅/에이전트 세션 탭, 리소스 격리.

---

## 테스트 방법 (Phase 1 완료 후)

1. **빌드·실행**: 루트에서 `yarn && yarn build:dev && yarn download:plugins` 후 `yarn browser start` 또는 `yarn electron package:preview`로 실행.
2. **채팅**: AI 채팅 패널에서 메시지 전송 → 오케스트레이터 턴 생성·추적 확인.
3. **인라인 적용/되돌리기**: Command Palette (Ctrl+Shift+P)에서 "Agent IDE: Apply All Changes in Chat" / "Revert All Changes in Chat" 실행.
4. **검증 루프**: 설정에서 `agentIde.verificationTaskLabel`에 빌드/테스트 태스크 라벨(예: `build`) 지정 후 "Agent IDE: Apply Changes and Run Verification" 실행. 실패 시 채팅에 결과 메시지 전달됨.
5. **타임아웃**: 설정에서 `agentIde.turnTimeoutMs`(예: 60000) 지정 시 해당 시간 초과 후 요청 취소 및 턴 실패 처리.

---

## 다음 액션 (즉시 가능)

1. **Theia AI 패키지 API 확인**  
   `node_modules/@theia/ai-chat`, `@theia/ai-ide`, `@theia/ai-mcp` 내 공개 인터페이스(세션, 메시지, 도구, LLM 호출)를 확인하여 `agent-ide-design.md`의 연동 포인트와 맞춤.

2. **agent-ide 확장 스켈레톤 생성**  
   - `theia-extensions/agent-ide/package.json` (기존 앱 package.json에 dependency 추가)  
   - `src/common/agent-protocol.ts` (Turn, Message, AgentExecutionRecord, Tool 스키마 등)  
   - `src/node/agent-orchestrator-service.ts`, `src/browser/agent-orchestrator-client.ts`  
   - `*-backend-module.ts`, `*-frontend-module.ts`로 등록.

3. **Subagent 1개로 흐름 검증**  
   기존 `.cursor/rules/record-command.mdc`와 연동하는 change-recorder Subagent를 등록하고, `/record` 입력 시 해당 Subagent가 호출되는지 확인.

---

*통합 문서 버전: 1.0 | 2026-02-26 | Planner·Design 산출물 기반*
