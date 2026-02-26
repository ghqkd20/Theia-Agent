# 변경 기록 (Change Log)

## 2026-02-26

- **applications/browser/package.json, applications/electron/package.json**: 브라우저·Electron 앱에 `theia-ide-agent-ide-ext` 확장 의존성을 추가하여 Agent IDE 확장 로딩을 지원.
- **theia-extensions/agent-ide/package.json**: Agent Orchestrator 기반 `theia-ide-agent-ide-ext` 확장 패키지 메타데이터와 빌드 스크립트를 정의.
- **theia-extensions/agent-ide/src/common/agent-protocol.ts**: 턴, 스트리밍, 실행 기록, 도구 메타데이터를 포함한 Agent IDE 공통 프로토콜 타입을 추가.
- **theia-extensions/agent-ide/src/node/agent-orchestrator-service.ts**: 인메모리 턴 스토어와 턴 상태 조회·업데이트를 제공하는 백엔드 오케스트레이터 서비스 기본 구현을 추가.
- **theia-extensions/agent-ide/src/browser/agent-ide-tools.ts**: 파일 읽기/쓰기와 터미널 명령 실행을 위한 Agent IDE 전용 AI ToolProvider 구현을 추가.
- **theia-extensions/agent-ide/tsconfig.json 및 기타 Agent IDE 확장 소스**: 프론트엔드·백엔드 모듈과 엔드포인트/클라이언트 골격을 포함하는 Agent IDE 확장 TypeScript 빌드 구성을 추가.
- **package.json, yarn.lock**: `@electron/node-gyp`를 `node-gyp@11.5.0`으로 고정하고 google-auth-library, puppeteer-core, openai 등 여러 의존성 버전을 최신으로 업데이트.
- **.cursor/agents/change-recorder.md, .cursor/rules/record-command.mdc**: `/record` 커맨드로 change-recorder 서브에이전트를 호출해 `.cursor/change-log.md`를 자동 갱신하는 규칙과 스펙 문서를 추가.
- **.cursor/rules/function-comments.mdc**: 새로 작성·수정하는 함수에 JSDoc/TSDoc 스타일 주석을 강제하는 규칙을 추가.
- **.cursor/rules/run-command.mdc**: `/run` 커맨드로 theia-blueprint 빌드와 브라우저 앱 실행을 자동화하는 워크플로우 규칙을 추가.
- **docs/RUN.md**: theia-blueprint 및 Agent IDE 개발 환경의 설치, 빌드, 실행 방법과 트러블슈팅을 문서화.
- **docs/agent-ide-prd.md, docs/agent-ide-design.md, docs/AGENT-IDE-ROADMAP.md**: Agent IDE 제품 요구사항, 설계, 로드맵을 정리한 문서를 추가.

## 2025-02-26

- **package.json**: resolutions에 `@electron/node-gyp` → `node-gyp@11.5.0` 추가
- **yarn.lock**: 위 의존성 변경에 따른 lockfile 업데이트
