# Multition Mobile

Ứng dụng Multition dùng React Native, Expo SDK 57, Expo Router, TypeScript và MVVM theo tính năng.

Xem [AGENTS.md](AGENTS.md) khi bắt đầu issue với agent.

## Chạy local

```bash
cp .env.example .env
npm ci
npm start
```

Các lệnh kiểm tra và chạy theo nền tảng:

```bash
npm run typecheck
npm run lint
npm run test:discovery-contract
npm run android
npm run ios
npm run web
```

## Dữ liệu cho Home và Search

Ở bản phát triển, `EXPO_PUBLIC_DISCOVERY_SOURCE=mock` dùng dữ liệu từ kiểu MVP. Đặt biến này thành `api` để gửi request HTTP và khởi động lại Metro. Bản phát hành luôn dùng API.

`EXPO_PUBLIC_API_URL` là URL gốc của Multition API, ví dụ `http://10.0.2.2:4000` trên Android Emulator hoặc `http://localhost:4000` trên iOS Simulator và web. Điện thoại thật dùng IP LAN của máy chạy backend. Bản phát hành dùng URL HTTPS do nhóm bàn giao.

| Màn hình | Request |
| --- | --- |
| Home | `GET /v1/competitions?featured=true`, thêm `category` khi chọn lĩnh vực |
| Search → Cuộc thi | `GET /v1/competitions`, thêm `q` khi có từ khóa |
| Search → Đội đang tuyển | `GET /v1/recruitment-posts`, thêm `q` khi có từ khóa |
| Chi tiết cuộc thi | `GET /v1/competitions/{competitionId}` và `GET /v1/recruitment-posts?competitionId={competitionId}` |
| Chi tiết bài tuyển | `GET /v1/recruitment-posts/{postId}` |

Danh sách gửi `nextCursor` của server khi người dùng chọn **Xem thêm**. Mock gắn cursor với endpoint và bộ lọc đã sinh ra nó. Các cuộc thi mẫu có URL HTTPS riêng dưới `example.org`. Đây là địa chỉ dành cho dữ liệu demo.

`npm run test:discovery-contract` kiểm tra DTO danh sách và chi tiết, quy tắc xác minh, cursor và URL của cả bốn request. Dùng `npm run mock:discovery-http` để chạy cùng fixture trên `127.0.0.1:4000`. Biến `MULTITION_FIXTURE_PORT` đổi cổng nếu cần. Fixture phục vụ bốn endpoint GET của luồng khám phá và dùng token thử nghiệm cố định để kiểm tra header Bearer và lỗi xác thực.

```bash
curl -H 'Authorization: Bearer discovery-fixture-token' \
  'http://127.0.0.1:4000/v1/competitions?featured=true'
```

Khi tích hợp phiên Google OAuth/Supabase, truyền hàm lấy access token hiện hành vào prop `getAccessToken` của `DiscoveryProvider`. Client sẽ gắn `Authorization: Bearer` cho mỗi request. Bản hiện tại chờ module phiên và các endpoint nghiệp vụ. [Issue API đọc cuộc thi và bài tuyển](https://github.com/Multition/multition-api/issues/6)

## Cấu trúc

```text
src/
├── app/                  # Route và điều hướng Expo Router
├── features/discovery/   # View, ViewModel, nguồn mock và API khám phá
├── lib/                  # HTTP client
└── types/                # Generated OpenAPI types
```

Kiểu nghiệp vụ nằm ở `src/types/generated/mvp-v1.d.ts`, sinh từ `multition-api/openapi/mvp-v1.yaml`. Dùng snapshot này để làm UI theo contract và mock trước khi API sẵn sàng. `core-api.d.ts` phản ánh OpenAPI do NestJS đang xuất. Cập nhật spec ở API repo rồi chạy `npm run contracts:sync` để sinh lại cả hai snapshot.

Home và Search có stack riêng trong `src/app/home` và `src/app/search`. Cả hai dùng chung màn chi tiết trong feature khám phá. URL chi tiết dùng tham số truy vấn, ví dụ `/home/competitions?competitionId=<id>` và `/search/recruitment-posts?postId=<id>`.
Link chi tiết cũ dạng `/competitions/<id>` và `/recruitment-posts/<id>` chuyển tới màn tương ứng trong tab Home.

## Ca kiểm thử issue #6

| Ca thao tác | Kết quả cần thấy |
| --- | --- |
| Cuộn danh sách Home | Logo cuộn lên. Tiêu đề **Cuộc thi nổi bật** và các bộ lọc ghim ở đầu. |
| Home → Thiết kế → Campus Design Challenge → Nova | Chi tiết cuộc thi chỉ hiện bài của Nova và Studio 24. Bài Nova hiện vai trò, kỹ năng, số suất và mức cam kết. |
| Search → Cuộc thi → nhập `campus design` → mở cuộc thi → quay lại | Cùng ID với Home. Vẫn ở tab Cuộc thi và giữ nguyên từ khóa. |
| Mở chi tiết cuộc thi và bài tuyển từ Home hoặc Search | Thanh điều hướng vẫn hiện và tab xuất phát vẫn được chọn. Khi chuyển tab rồi quay lại, mỗi tab giữ màn đang xem. |
| Cuộn chi tiết bài tuyển | Thẻ trưởng đội và nút **Trao đổi với trưởng đội** nằm trong nội dung. Nút **Ứng tuyển vào đội** ghim ngay trên thanh điều hướng. Hai nút là giao diện chờ tính năng tương ứng. |
| Search → Đội đang tuyển → nhập `doi moi sang tao` | Bài của Spark có nhãn Chưa xác minh và mở được. Cùng từ khóa ở tab Cuộc thi hiện trạng thái rỗng. |
| Home → Kinh doanh hoặc Search → nhập từ khóa không khớp | Hiện trạng thái rỗng. Danh sách có thể cuộn trong khi thanh tìm luôn nằm trên màn hình. |
| Mở Nguồn chính thức → quay lại app | Giữ chi tiết cuộc thi đang xem. |
| Chế độ API → ngắt kết nối hoặc trả lỗi HTTP → khôi phục → Thử lại | Hiện lỗi, rồi hiện trạng thái tải và kết quả khi request thành công. |

[Issue mobile #6](https://github.com/Multition/multition-mobile/issues/6) · [Phân công Assignment 3](https://github.com/Multition/multition-docs/blob/main/development/assignment-3-handoff.md)

## APK Android

Profile `release` trong `eas.json` tạo APK cài trực tiếp. Liên kết repo với dự án EAS của nhóm, thiết lập thông tin ký build Android và đặt `EXPO_PUBLIC_API_URL` thành URL HTTPS của backend trong môi trường `production` trên EAS.

```bash
eas build --platform android --profile release
```

Sau build tương tác đầu tiên, lưu `EXPO_TOKEN` trong GitHub Actions Secrets rồi chạy workflow **Build Android APK** từ `main` hoặc tag `v*`.

Tăng `version` và `android.versionCode` khi phát hành. Kiểm tra tải, cài và dùng bằng mạng ngoài trên Android 13 (API 33), rồi ghi APK và commit tương ứng vào GitHub Release.

[Kiến trúc và kế hoạch Assignment 3](https://github.com/Multition/multition-docs/blob/main/architecture/assignment-3.md)
