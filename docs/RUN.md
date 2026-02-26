# 실행 방법 (yarn 없을 때)

이 프로젝트는 **Yarn 1.x**와 **Node.js 20+**를 사용합니다. 터미널에 `yarn`이 없으면 아래 중 하나로 설치한 뒤 실행하면 됩니다.

---

## 어떤 방법이 맞는지 (권장 순서)

1. **가능하면 Yarn 전역 설치 후 루트에서 실행**  
   - `corepack enable` + `corepack prepare yarn@1.22.22 --activate` 또는 `npm install -g yarn`  
   - 루트에서: `yarn && yarn build:dev && yarn download:plugins` → `yarn browser start`  
   - 빌드 시 메모리 부족하면: `NODE_OPTIONS=--max-old-space-size=8192 yarn build:dev`

2. **Yarn이 PATH에 없을 때**  
   - 루트에서: `npx yarn`으로 동일한 스크립트 실행 (예: `npx yarn build:dev`, `npx yarn browser start`).  
   - 반드시 **프로젝트 루트**에서 실행해야 워크스페이스(예: `theia-ide-agent-ide-ext`)가 올바르게 링크됩니다.

3. **네이티브 빌드 실패 시**  
   - `@vscode/ripgrep` 바이너리: `node node_modules/@vscode/ripgrep/lib/postinstall.js`  
   - `node-pty`(spawn-helper): macOS에서 C++ 툴체인 필요. **Xcode Command Line Tools** 설치 후 `yarn`(또는 `npx yarn`)으로 재설치.  
   - `'functional' file not found` 등 C++ 오류가 나면 터미널에서 `xcode-select --install` 실행 후 다시 시도.

---

## 1. Yarn 설치 (둘 중 하나)

### 방법 A: Corepack 사용 (Node 16.10+ 권장)

Node.js를 설치했다면 Corepack으로 Yarn을 켤 수 있습니다.

```bash
corepack enable
corepack prepare yarn@1.22.22 --activate
```

이후 터미널에서 `yarn` 사용 가능합니다.

### 방법 B: npm으로 전역 설치

```bash
npm install -g yarn
```

---

## 2. 의존성 설치 및 빌드

프로젝트 루트(`theia-blueprint`)에서:

```bash
# 의존성 설치 (네이티브 모듈 포함)
yarn

# 개발용 빌드 (빠르고 리소스 적게 사용)
# 메모리 부족 시: NODE_OPTIONS=--max-old-space-size=8192 yarn build:dev
yarn build:dev

# 플러그인 다운로드
yarn download:plugins
```

한 번에 실행:

```bash
yarn && yarn build:dev && yarn download:plugins
```

Yarn이 PATH에 없으면 `npx yarn`으로 대체 (예: `npx yarn && npx yarn build:dev && npx yarn download:plugins`).

---

## 3. 앱 실행

### 브라우저에서 실행

```bash
yarn browser start
```

실행 후 브라우저에서 **http://localhost:3000** 접속.

### Electron(데스크톱) 미리보기

```bash
yarn electron package:preview
```

빌드 결과는 `applications/electron/dist`에 생성됩니다. 해당 폴더의 실행 파일을 실행하면 됩니다.

---

## 4. Yarn 없이 npx로만 실행 (임시)

`yarn`을 설치하지 않고, 이미 `node_modules`가 있다면:

```bash
# 의존성은 npm으로 (workspace 호환 제한 있음)
npm install

# 스크립트는 npx로
npx yarn build:dev
npx yarn download:plugins
npx yarn browser start
```

**주의**: 이 프로젝트는 `package.json`의 `workspaces`로 Yarn 워크스페이스를 쓰므로, 장기적으로는 **Yarn 설치(방법 A 또는 B)**를 권장합니다.

---

## 요약

| 목적           | 명령어 |
|----------------|--------|
| Yarn 켜기      | `corepack enable` 후 `corepack prepare yarn@1.22.22 --activate` |
| 설치·빌드·플러그인 | `yarn && yarn build:dev && yarn download:plugins` |
| 브라우저 실행   | `yarn browser start` → http://localhost:3000 |
| Electron 미리보기 | `yarn electron package:preview` |

---

## 5. 실행하면서 실제로 겪은 대표 오류들 (macOS)

아래는 이 저장소를 실제로 빌드·실행하면서 겪었던 오류와 해결 방법을 정리한 것입니다. 비슷한 메시지가 보이면 그대로 따라 하면 됩니다.

- **C++ 헤더 오류 (`'functional' file not found` 등 node-gyp 관련 에러)**  
  - 원인: Xcode / Command Line Tools 설치 또는 라이선스 미동의.  
  - 해결:
    ```bash
    # 1회만 실행
    xcode-select --install          # 설치 안내가 나오면 설치
    sudo xcodebuild -license        # 약관 끝까지 읽고 agree 입력
    
    # 그 다음 다시
    cd /Users/heojeonghun/Desktop/theia-blueprint
    yarn
    NODE_OPTIONS=--max-old-space-size=8192 yarn build:dev
    ```

- **`Cannot find module 'node-pty/build/Release/spawn-helper'`**  
  - 원인: `node-pty` 네이티브 바이너리가 아직 빌드되지 않았거나, electron 재빌드 과정에서 되돌려진 경우.  
  - 해결:
    ```bash
    cd /Users/heojeonghun/Desktop/theia-blueprint/node_modules/node-pty
    ../.bin/node-gyp rebuild
    ls build/Release   # 여기에서 spawn-helper 가 보이면 정상
    ```

- **`Cannot find module 'drivelist/build/Release/drivelist.node'`**  
  - 해결:
    ```bash
    cd /Users/heojeonghun/Desktop/theia-blueprint/node_modules/drivelist
    ../.bin/node-gyp rebuild
    ls build/Release   # drivelist.node 존재 확인
    ```

- **`Can't resolve '../build/Release/keytar.node'` (keytar 관련 오류)**  
  - 해결:
    ```bash
    cd /Users/heojeonghun/Desktop/theia-blueprint/node_modules/keytar
    ../.bin/node-gyp rebuild
    ls build/Release   # keytar.node 존재 확인
    ```

- **Electron 빌드 중 `theia-ide-electron-app: ✖ Rebuild Failed (cpu-features, native-keymap, ssh2 ...)`**  
  - 원인: Electron 용 네이티브 모듈 재빌드 실패.  
  - **브라우저에서만 IDE를 쓸 때는 이 오류를 무시해도 됩니다.**  
    - 즉, `yarn build:dev` 가 브라우저 앱까지 성공했다면, Electron 관련 오류가 남아 있어도 `yarn browser start` 로 브라우저 IDE는 정상 실행 가능합니다.

- **`yarn download:plugins` 중 `SyntaxError: Unexpected end of JSON input` (download-plugins.js)**  
  - 원인: 이전 플러그인 다운로드가 중간에 끊겨 `plugins/**/package.json` 이 깨진 상태.  
  - 해결:
    ```bash
    cd /Users/heojeonghun/Desktop/theia-blueprint
    rm -rf plugins
    yarn download:plugins
    ```

