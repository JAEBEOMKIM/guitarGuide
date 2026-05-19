# 🎸 Guitar Fretboard

일렉기타 프렛보드 위에 **스케일** 또는 **코드**의 음을 시각화합니다.
각 위치에 **음도 (scale degree)** 라벨을 함께 표시 — 1, b3, 5, b7 등.

## 기능

- 6현 22프렛(12~24 조절 가능) 인터랙티브 프렛보드 (SVG)
- **스케일 모드** — 12 종 스케일 지원:
  Major, Natural Minor, Harmonic Minor, Melodic Minor,
  Major / Minor Pentatonic, Blues, Dorian, Phrygian, Lydian, Mixolydian, Locrian
- **코드 모드** — 25+ 종 코드 접미어 파싱:
  `C`, `m`, `7`, `maj7`, `m7`, `dim`, `dim7`, `m7b5`, `aug`, `sus2`, `sus4`,
  `6`, `m6`, `9`, `maj9`, `m9`, `add9`, `mM7`, `7#5`, `7b5`, `7sus4`, `6/9`, `madd9`, `11`, `13`
  - 입력 예시: `Cmaj7`, `Am`, `Bbm7b5`, `F#dim`, `G7sus4`
- **튜닝 자유 설정** — 각 줄별로 음 변경 + "표준 튜닝" 1-클릭 복원
- **표시 옵션**:
  - 라벨: 음도 / 음명 / 둘 다
  - 플랫(♭) ↔ 샵(#) 표기 전환
  - 루트 음 강조 (다른 색상)
  - 개방현 음 표시 토글
- 다크 모드 자동 (`prefers-color-scheme`)
- 모바일 반응형 (프렛보드는 가로 스크롤)

## 사용법

```bash
# 의존성 설치
npm install

# 개발 서버 (http://localhost:5173)
npm run dev

# 프로덕션 빌드
npm run build

# 타입 검사
npm run typecheck
```

## 프로젝트 구조

```
src/
├── main.tsx              React 진입점
├── App.tsx               메인 페이지 — 상태 + 레이아웃
├── styles.css            전역 스타일 + CSS 변수 + 다크모드
├── theory/
│   ├── notes.ts          CHROMATIC, noteToSemitone, semitoneToNote, fretSemitone
│   ├── scales.ts         SCALES 사전 + scalePositions()
│   └── chords.ts         CHORDS 사전 + parseChord() + chordPositions()
└── components/
    ├── Fretboard.tsx     SVG 프렛보드 렌더러
    ├── ScalePicker.tsx   루트 + 스케일 선택
    ├── ChordSearch.tsx   코드 입력 + 파싱 + 빠른 선택 칩
    └── DisplayOptions.tsx 라벨 모드 / 플랫 / 루트 강조 / 프렛 수
```

## 음악 이론 데이터 추가

스케일 추가 — `src/theory/scales.ts` 의 `SCALES` 객체에 한 줄:
```ts
'my-scale': { id:'my-scale', name:'My Scale', intervals:[0,2,3,...], degrees:['1','2','b3',...] },
```

코드 접미어 추가 — `src/theory/chords.ts` 의 `CHORDS` 객체에 한 줄:
```ts
'9b5': { suffix:'9b5', name:'Dominant 9♭5', intervals:[0,4,6,10,14], degrees:['1','3','b5','b7','9'] },
```

## 기술

- **Vite 6** + **React 19** + **TypeScript 5.6** — 가벼운 단일 페이지 도구
- 추가 라이브러리 없음 (제로 의존성 외 react/react-dom/vite/ts)
- SVG 인라인 렌더링, CSS 변수 기반 테마

## 향후 추가 후보

- 클릭 → 음 재생 (Web Audio API)
- 코드 voicing/fingering 모드 (open chord shapes, barre)
- CAGED 시스템 시각화
- 좌수/우수 토글
- 7현 / 베이스 4현 / 만돌린 등 다른 악기 지원
