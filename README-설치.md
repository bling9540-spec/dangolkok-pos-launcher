# 단골콕 주문접수 — 윈도우 떠다니는 아이콘 런처 (설치 안내)

매장 `POSBANK` 포스기 화면에 배민 `주문접수` · `요기요 주문접수` · `쿠팡 POS`처럼
**항상 맨 위에 떠 있는 `단골콕 주문접수` 아이콘**을 만들어 주는 작은 윈도우 프로그램이에요.

- 아이콘 **클릭 1번** → 단골콕 사장님 POS 창이 바로 앞으로 열려요 (`https://pickle2-staging.web.app/pos/`)
- 아이콘을 **마우스로 끌어서** 배민·요기요·쿠팡 옆 원하는 자리에 놓으면, 다음에 켜도 그 자리에 있어요
- 새 주문이 들어오면 아이콘에 **붉은 숫자 + 깜빡임**이 나타나요
- 포스기 **전원을 켜면 자동으로 실행**돼요 (끄고 켜기 가능)
- 창을 닫아도 **작업표시줄 오른쪽 트레이**에 남아 있어요
- `COM1 · 9600` 시리얼 프린터를 POS에서 **팝업 없이 바로** 쓸 수 있어요

> 이 프로그램은 `work/pickle-2.0/pos/`(단골콕 POS 웹)이나 `order/`(손님 주문) 파일을 전혀 건드리지 않아요.
> `pos-launcher/` 폴더 안에만 들어 있는 독립 프로그램이에요.

---

## 0. 다운로드 (GitHub Release)

- **Release 페이지**: https://github.com/bling9540-spec/dangolkok-pos-launcher/releases/tag/pos-launcher-v1.0.0
- 설치본은 업로드 용량 한도 때문에 2조각으로 나뉘어 있습니다:
  `DangolKok-POS-Setup-1.0.0.exe.part1` + `.part2` + `DangolKok-POS-Setup-Join-and-Run.bat`
  → 세 파일을 같은 폴더에 받고 bat을 더블클릭하면 자동으로 합쳐져 설치가 시작됩니다.
- 포터블: `DangolKok-POS-Portable-1.0.0.exe.part1` + `.part2` → cmd에서 `copy /b`로 합치기.

## 1. 설치 (1분)

### 방법 A — 설치 파일(.exe)로 설치 (추천 · 자동 실행에 필요)

1. `DangolKok-POS-Setup-1.0.0.exe` 파일을 더블클릭해요.
2. 「예」 → 「다음」 → 「설치」만 누르면 끝이에요.
3. 바탕화면에 생긴 **`단골콕 주문접수`** 아이콘을 더블클릭해요. (설치 끝나면 자동으로 한 번 실행돼요)
4. 화면 오른쪽 위에 **민트색 `단골콕 / 주문접수` 아이콘**이 떠요. 끝!

> 설치 파일이 없다면 → 「5. 만드는 사람용」의 GitHub Actions(1클릭 빌드)로 만들어요.

### 방법 B — 압축 풀어서 바로 실행 (설치 없이 미리 써 보기)

1. `DangolKok-POS-win-x64-1.0.0-unpacked.zip` 압축을 풀어요. (예: `C:\단골콕`)
2. 폴더 안의 **`DangolKokPOS.exe`** 를 더블클릭해요.
3. 똑같이 민트색 아이콘이 떠요.
   - 이 방식도 자동 실행이 돼요(단, 압축을 푼 폴더를 옮기면 자동 실행 경로가 어긋나니 폴더를 고정해서 써 주세요).
   - 이 폴더를 바탕화면으로 끌어다 놓고 바로 가기를 만들어 두면 편해요.

> 처음 실행할 때 윈도우가 “PC를 보호했습니다(Windows의 PC 보호)” 창을 띄우면
> 「추가 정보」 → 「실행」을 누르면 돼요. (서명 없는 자체 제작 프로그램이라 뜨는 안내예요)

---

## 2. 쓰는 방법

| 하고 싶은 것 | 이렇게 해요 |
|---|---|
| POS 열기 | 떠 있는 **단골콕 아이콘을 한 번 클릭** |
| 아이콘 위치 옮기기 | 아이콘을 **꾹 누른 채로 끌어서** 원하는 자리에 놓기 (자동 저장) |
| 설정 메뉴 | 아이콘을 **오른쪽 클릭** |
| 신규 주문 확인 | 아이콘 오른쪽 위 **빨간 숫자 배지 + 깜빡임** → 클릭해서 POS 보기 |
| 트레이에서 열기 | 작업표시줄 오른쪽 아래 **단골콕 로고 클릭** |

### 아이콘 오른쪽 클릭 메뉴

- **단골콕 POS 열기** — POS 창을 바로 앞으로
- **시작 시 자동 실행** — 체크되어 있으면 포스기를 켤 때 자동으로 실행 (기본: 켜짐)
- **항상 위 (Always on Top)** — 체크되어 있으면 다른 프로그램 위에 항상 떠 있음 (기본: 켜짐)
- **종료** — 프로그램 완전히 끄기

### 트레이(작업표시줄 오른쪽) 메뉴

- 단골콕 POS 열기 / 떠다니는 아이콘 숨기기·보이기
- 시작 시 자동 실행 / 항상 위
- `프린터 포트: COM1 · 9600 bps (자동 연결)` — 지금 자동 연결 중인 포트 표시
- 종료

> POS 창의 **X(닫기)** 를 눌러도 프로그램은 꺼지지 않아요. POS 창만 닫히고, 떠다니는 아이콘과 트레이는 그대로 남아서
> 아이콘을 다시 클릭하면 POS가 새로 열려요. 완전히 끄려면 **아이콘 우클릭 → 종료**를 눌러요.

---

## 3. 프린터 (POSBANK 내장 프린터 · COM1 · 9600)

이 런처는 크롬·엣지와 달리 **포트 선택 팝업 없이** 저장된 포트를 자동으로 골라요.

1. 단골콕 POS 창에서 **설정(⚙) → 프린터 설정**으로 가요.
2. `프린터 사용하기`가 켜져 있는지, `통신 속도`가 **`9600`** 인지 확인해요.
3. **`+ 프린터 연결`** 을 누르면 → 런처가 **`COM1`을 자동으로 선택**해요. (팝업 없음)
4. `테스트 출력`을 눌러 빌지가 나오면 성공!

- 처음 한 번 자동 선택된 포트(COM1)는 `config.json`에 저장돼서 다음부터도 같은 포트를 골라요.
- **프린터 연결이 안 될 때**
  - `배민주문접수` 등 다른 프로그램이 COM1을 쓰고 있으면 그 프로그램을 잠시 닫고 `+ 프린터 연결`을 다시 눌러요.
  - 포트가 `COM1`이 아닌 경우(USB 변환기 등)에도 런처가 첫 번째 프린터 포트를 자동으로 골라요. 어떤 포트를 골랐는지는 트레이 메뉴의 `프린터 포트: …` 에서 확인할 수 있어요.

---

## 4. 자주 묻는 것

**Q. 아이콘이 안 보여요.**
→ 트레이(작업표시줄 오른쪽 `^` 안)의 단골콕 로고를 오른쪽 클릭 → `떠다니는 아이콘 보이기`.
→ 두 모니터를 쓰다가 모니터를 바꿨다면, 아이콘 위치가 자동으로 화면 안쪽으로 돌아와요.

**Q. POS가 흰 화면이에요 / 연결 오류가 떠요.**
→ 인터넷이 잠깐 끊기면 `단골콕 POS에 연결하는 중이에요` 화면이 뜨고 **5초마다 자동으로 다시 시도**해요. 「지금 다시 시도」를 눌러도 돼요.

**Q. 로그인을 다시 해야 하나요?**
→ 한 번 로그인하면 다음에 켤 때도 유지돼요. (POS 전용 저장 공간에 따로 보관)

**Q. 자동 실행을 끄고 싶어요.**
→ 아이콘 우클릭 → `시작 시 자동 실행` 체크 해제. (또는 트레이 메뉴에서)

**Q. 설정을 처음 상태로 되돌리고 싶어요.**
→ 프로그램을 종료한 뒤 아래 설정 파일을 지우고 다시 실행해요.
- 설치본·압축 실행본: `%APPDATA%\단골콕 주문접수\config.json`
- 소스에서 직접 실행(개발): `pos-launcher\config.json`

**Q. POS 주소를 바꾸고 싶어요.**
→ `config.json`의 `posUrl` 값을 바꾸고 다시 실행해요. (기본값 `https://pickle2-staging.web.app/pos/`)

---

## 5. 만드는 사람용 (개발·빌드)

### 폴더 구성

| 파일 | 하는 일 |
|---|---|
| `main.js` | 메인 프로세스 — 아이콘 위젯 창, POS 창, 트레이, 자동 실행, Web Serial 자동 선택, 신규 주문 배지 |
| `preload.js` | 아이콘 위젯에 안전한 API(`window.dangolkok`)만 노출 |
| `pos-preload.js` | POS 창에 선택 훅(`window.dangolkokLauncher.setBadge(n)`)만 노출 (POS 웹은 수정하지 않음) |
| `widget.html` | 88×88 민트 `단골콕 / 주문접수` 아이콘 타일 + 빨간 배지·깜빡임 + 드래그/클릭/우클릭 |
| `offline.html` | POS 접속 실패 시 5초 자동 재시도 화면 |
| `icon.png` · `icon.ico` · `build/icon.ico` | 기존 단골콕 로고(`pos/icons/icon-512.png`)에서 만든 앱·트레이·실행파일 아이콘 |
| `config.json` | 아이콘 마지막 위치(`widget.x/y`), 자동 실행, 항상 위, 저장된 시리얼 포트, POS 주소 |
| `package.json` | `electron` + `electron-builder` 설정 (Windows NSIS 설치본 + 포터블 `.exe`) |
| `.github/workflows/build-pos-launcher.yml` | GitHub Actions(윈도우 러너) 1클릭 `.exe` 빌드 초안 |

### 신규 주문 배지 IPC 훅

- 아이콘 위젯: `window.dangolkok.setBadge(3)` / `window.dangolkok.setBadge(0)`
- POS 창: `window.dangolkokLauncher.setBadge(3)` (preload 훅 — POS 화면을 나중에 고칠 때 바로 사용 가능)
- 추가로 런처가 POS 화면의 좌측 레일 배지(`#railBadgeOrders`)를 1.5초마다 읽어서 자동으로 반영해요. (읽기만 함)

### 문법 검증

```bash
node --check main.js
node --check preload.js
node --check pos-preload.js
npm run check        # 위 3개 한 번에
```

### 윈도우 `.exe` 만들기

**A. 윈도우 PC에서 (가장 확실)**

```powershell
cd work\pickle-2.0\pos-launcher
npm install
npm run check
npm run build:win
```

→ `dist\DangolKok-POS-Setup-1.0.0.exe` (설치본) 과 `dist\DangolKok-POS-Portable-1.0.0.exe` (포터블 한 파일) 이 만들어져요.

**B. GitHub Actions 1클릭 빌드 (윈도우 PC가 없을 때)**

1. 이 `pos-launcher` 폴더를 저장소 루트로 올려요. (이미 `.github/workflows/build-pos-launcher.yml` 포함)
   - 다른 저장소 안에 넣을 때는 이 워크플로 파일을 저장소 루트의 `.github/workflows/`로 옮기고 각 step에 `working-directory: work/pickle-2.0/pos-launcher`를 추가해요.
2. GitHub → **Actions** → **build-pos-launcher** → **Run workflow** 클릭.
3. 끝나면 Artifacts의 **DangolKok-POS-Launcher-Windows** 안에 `.exe` 2개가 들어 있어요.
4. `pos-launcher-v1.0.0` 같은 태그를 푸시하면 같은 `.exe`가 GitHub Release에도 첨부돼요.

**C. 리눅스에서 빌드했을 때 (이번 제작 환경)**

- `electron-builder --win --x64 --dir -c.win.signAndEditExecutable=false` → **`dist/win-unpacked/`** 생성 성공.
  (`DangolKokPOS.exe` + `resources/app.asar` — 이 폴더를 통째로 zip 해서 윈도우에서 바로 실행 가능)
- NSIS 설치본(`--win nsis`)은 **wine이 필요**해요. 이 환경에는 wine이 없어서
  `spawn wine ENOENT` 로 실패해요. (윈도우 러너 GitHub Actions 또는 윈도우 PC에서 만들면 해결)
- 포터블(`--win portable`)은 wine 없이 진행되지만, 이 컨테이너(4GB RAM)의 리눅스 `makensis`가
  100MB 넘는 페이로드를 넣을 때 SIGBUS(Bus error)로 죽어서 완성되지 않아요.
  (Electron 45 앱 덩치 ≈ 375MB — Windows 러너에서는 정상 빌드됨)

---

## 6. 설정 파일(`config.json`) 예시

```json
{
  "posUrl": "https://pickle2-staging.web.app/pos/",
  "widget": { "x": null, "y": null },
  "autoLaunch": true,
  "alwaysOnTop": true,
  "serialPort": { "portName": "COM1", "baudRate": 9600, "portId": null, "displayName": null },
  "posWindow": { "width": 1360, "height": 860, "maximized": true }
}
```

- `widget.x`, `widget.y` — 아이콘 마지막 위치(픽셀). 처음에는 `null`(오른쪽 위 기본 위치)이고, 한 번 끌면 그 자리로 저장돼요.
- `autoLaunch`, `alwaysOnTop` — 우클릭 메뉴에서 바꾼 값이 그대로 저장돼요.
- `serialPort` — Web Serial로 자동 선택된 포트 정보(포트 이름 · 통신 속도). 첫 연결 때 자동으로 채워져요.
