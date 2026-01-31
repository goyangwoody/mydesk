# MyDesk - Photo Gallery with Local Admin

정적 갤러리(SSG) + `photos.json`(manifest) 단일 소스 기반의 사진 갤러리 시스템입니다.
Local Admin을 통해 사진의 위치 정보를 관리합니다.

## 📋 프로젝트 구조

```
mydesk/
├── admin/
│   ├── server/           # Local Admin Server (Express)
│   │   └── index.js      # API 엔드포인트 + 파일 I/O
│   ├── ui/               # Admin UI (React + Vite)
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── utils/
│   │   │   ├── App.tsx
│   │   │   ├── store.ts  # Zustand 상태 관리
│   │   │   ├── api.ts    # API 클라이언트
│   │   │   └── types.ts
│   │   └── package.json
│   └── shared/           # 공유 타입/스키마
│       ├── types.ts
│       └── photos.schema.json
├── data/
│   ├── photos.json       # 📸 단일 데이터 소스
│   └── backups/          # 자동 백업
├── package.json
├── .env.example
└── .gitignore
```

## 🚀 설치 및 실행

### 1. 의존성 설치

```bash
npm run setup
```

또는 개별 설치:

```bash
npm install
cd admin/ui && npm install
```

### 2. 환경 변수 설정

```bash
cp .env.example .env
```

`.env` 파일을 열고 Google Places API 키를 설정합니다:

```env
GOOGLE_PLACES_API_KEY=your_api_key_here
ADMIN_PORT=3001
```

### 3. Admin 실행

```bash
npm run admin
```

이 명령어는 다음을 동시에 실행합니다:
- **Admin Server**: http://localhost:3001
- **Admin UI**: http://localhost:5173

## 🔑 Google Places API 설정

1. [Google Cloud Console](https://console.cloud.google.com)에서 프로젝트 생성
2. **Places API (New)** 활성화
3. API 키 생성 후 제한 설정:
   - HTTP referrer: `http://localhost:*`

### 사용되는 API

- **Autocomplete (New)**: 장소 검색 자동완성
- **Place Details (New)**: 장소 상세 정보 (FieldMask 필수)

## 📸 Admin 사용법

### 3패널 레이아웃

| 왼쪽 | 가운데 | 오른쪽 |
|------|--------|--------|
| 사진 목록 | 지도 미리보기 | 위치 편집 |

### 워크플로우

1. **사진 선택**: 왼쪽 패널에서 사진 클릭
2. **도시 검색**: 오른쪽 패널에서 도시 입력 (필수)
3. **주변 장소 검색**: 랜드마크/명소 입력 (선택)
4. **저장**: `Ctrl+S` 또는 저장 버튼

### 키보드 단축키

| 단축키 | 기능 |
|--------|------|
| `←` `→` | 이전/다음 사진 |
| `Shift+Click` | 범위 선택 |
| `Ctrl+Click` | 다중 선택 |
| `Ctrl+S` | 저장 |
| `Enter` | 저장 |
| `Esc` | 변경 취소 |

### 반복 작업 가속

- **"이전 위치 복사"**: 이전에 저장한 위치를 현재 사진에 적용
- **배치 적용**: 여러 사진 선택 후 동일 위치 일괄 적용

## 📊 데이터 스키마

### Photo

```typescript
interface Photo {
  id: string;                    // 고유 ID (파일 기반 slug)
  captureDate: string | null;    // 촬영일 (ISO 8601)
  tags: string[];                // 태그
  location: Location | null;     // 위치 정보
  assets: PhotoAssets;           // 이미지 경로
}
```

### Location

```typescript
interface Location {
  city: {
    name: string;      // 도시명 (예: "Seogwipo")
    region: string;    // 지역 (예: "Jeju")
    country: string;   // 국가코드 (예: "KR")
    placeId: string;   // Google Place ID
  };
  nearby?: {
    name: string;      // 장소명 (예: "Oedolgae Rock")
    placeId: string;
  };
  publicPoint: {
    lat: number;       // 위도 (라운딩됨)
    lon: number;       // 경도 (라운딩됨)
  };
  source: "manual_places" | "exif" | "inherited";
  updatedAt: string;   // 수정 시간
}
```

### 공개 좌표 정책

- `publicPoint`는 지도 표시용이며 **소수점 2자리로 라운딩**
- 정밀도 약 1km 수준으로 정확한 위치 노출 방지
- `nearby`가 있으면 nearby 좌표 기반, 없으면 city 중심 좌표 사용

## 🔌 API 엔드포인트

### Photos API

| Method | Endpoint | 설명 |
|--------|----------|------|
| `GET` | `/api/photos` | 사진 목록 (필터링/정렬 지원) |
| `GET` | `/api/photos/:id` | 단일 사진 조회 |
| `PUT` | `/api/photos/:id/location` | 위치 업데이트 |
| `PUT` | `/api/photos/batch/location` | 배치 위치 업데이트 |
| `DELETE` | `/api/photos/:id/location` | 위치 삭제 |
| `GET` | `/api/stats` | 통계 조회 |

### Places API (Proxy)

| Method | Endpoint | 설명 |
|--------|----------|------|
| `POST` | `/api/places/autocomplete` | 장소 자동완성 |
| `GET` | `/api/places/:placeId` | 장소 상세 정보 |

### 쿼리 파라미터 (GET /api/photos)

| 파라미터 | 값 | 설명 |
|----------|-----|------|
| `unlocatedOnly` | `true` | 미지정 사진만 |
| `search` | 문자열 | ID/태그 검색 |
| `sortBy` | `date-newest`, `date-oldest`, `unlocated-first`, `id` | 정렬 |

## 🔒 보안

- **API 키**: `.env.local`에만 저장, Git에 커밋 금지
- **키 제한**: HTTP referrer에 `localhost`만 허용
- **Admin 라우트**: 배포 시 제외 또는 접근 차단 권장

## 📝 백업

저장 시 자동으로 백업 생성:

```
data/backups/photos_2026-01-24_10-00-00.json
```

## 🚀 배포 워크플로우

1. Admin에서 위치 편집 → 저장
2. `photos.json` 변경 확인
3. Git commit & push
4. CI/CD 파이프라인에서 정적 사이트 빌드/배포

---

## License

MIT
