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

Khi dùng API, layout truyền token Supabase của phiên hiện hành qua `ApplicationProviders` tới `DiscoveryProvider`. Client dùng header `Authorization: Bearer`. [Issue API đọc cuộc thi và bài tuyển](https://github.com/Multition/multition-api/issues/6)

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

## Ca kiểm thử issue #11

Ở bản phát triển, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=mock` và mở **Cá nhân**. Mặc định app dùng tài khoản mẫu Nguyễn An. Nút **Đổi sang trưởng đội** chuyển sang Minh Anh, trưởng đội Nova, Byte Builders và Spark. Hai tài khoản dùng chung bộ đơn và đội hình trong phiên chạy. Tải lại app để khởi tạo lại dữ liệu mẫu.

| Ca | Thao tác và kết quả cần thấy |
| --- | --- |
| Nộp và theo dõi | Tìm bài Nova hoặc Studio 24, chọn **Ứng tuyển vào đội** để mở hộp thoại gửi. Dùng **Thêm lời nhắn hoặc CV** trên bài nếu có nội dung bổ sung. Hộp thoại thành công có **Xem ứng tuyển của tôi** và **Về Trang chủ**. |
| Rút đơn | Trên bài tuyển hoặc **Ứng tuyển của tôi**, chọn **Rút ứng tuyển** và xác nhận. Đơn chuyển sang **Đã rút đơn** và vẫn hiện trong lịch sử. |
| Xét đơn | Đổi sang trưởng đội, vào **Đội & bài đăng của tôi → Nova → Xem ứng viên**. Mở một đơn để xem lời nhắn, hồ sơ và quyền xem CV. Xác nhận ứng viên đưa app về màn quản lý với đội hình đã cập nhật. Trong **Đã xử lý**, các đơn còn lại của bài hiện lý do **Bài tuyển đã đủ người**. |
| Cuộc thi chờ xác minh | Ứng viên gửi đơn từ màn của Spark và mở thẻ theo dõi riêng từ hộp thoại xác nhận. Trưởng đội vào bài Spark, thấy lý do chờ xác minh, nút chấp nhận bị khóa và vẫn có thể từ chối. |
| Mất phản hồi | Bật **Mô phỏng mất phản hồi thao tác ghi tiếp theo** ở tab **Cá nhân**. Gửi đơn hoặc chấp nhận, rồi bấm thử lại. Chỉ có một đơn hoặc một lượt gia nhập đội. |
| Xem đội và rời đội | Ứng viên được chấp nhận mở **Xem đội hình → Mở chat nhóm**. Khi rời, đội biến mất khỏi danh sách hiện tại, đơn giữ trạng thái **Đã chấp nhận** và đường dẫn đội hoặc chat cũ hết quyền. |

`npm run test:applications-contract` kiểm tra lớp HTTP, Problem Details, làm mới token, retry và các chuyển trạng thái khó tái lập bằng thao tác tuần tự.

Để dùng môi trường tích hợp, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=api` và `EXPO_PUBLIC_API_URL` theo môi trường rồi khởi động lại Metro. Cấu hình Supabase theo phần kiểm thử issue #8. Sau HTTP 401, lớp REST có thể làm mới token một lần rồi gửi lại yêu cầu. Các build phát hành dùng HTTP theo OpenAPI. API ứng tuyển, CV và chat cần môi trường có các endpoint MVP và tài khoản kiểm thử có vai trò tương ứng. Chat từ đội hình dùng cùng màn hội thoại với hộp Tin nhắn.

Kết quả kiểm tra nghiệp vụ của bản trước khi chỉnh giao diện theo Figma

- `npm run typecheck` và `npm run lint` đều đạt.
- `npm run test:applications-contract` đạt 5/5. `npm run test:discovery-contract` đạt 5/5.
- Đã mở bài Nova, xác nhận gửi, thử gửi lại sau khi mất phản hồi và mở danh sách từ màn **Đã gửi ứng tuyển**. Danh sách hiển thị đúng một đơn Nova ở trạng thái **Đang chờ duyệt**.
- Đã mở đội hình bằng tài khoản trưởng đội, chấp nhận đơn Nova vào suất cuối và thấy các đơn còn lại đóng với lý do **Bài tuyển đã đủ người**.
- Đã đổi về ứng viêna, mở đội hình 4/4 và lịch sử cht, rời Nova rồi mở lại đơn từ lịch sử. Đơn vẫn là **Đã chấp nhận** và màn chi tiết báo quyền xem đội đã kết thúc.
- Đã gửi và rút đơn Studio 24. Lịch sử vẫn hiển thị đơn với trạng thái **Đã rút đơn**.
- Đã gửi đơn vào Spark khi cuộc thi chờ xác minh. Màn trưởng đội hiển thị lý do chờ, khóa nút chấp nhận và chuyển đơn sang **Đã từ chối** khi xác nhận từ chối.

Kết quả sau khi chỉnh giao diện theo Figma

- `npm run typecheck`, `npm run lint` và `git diff --check` đều đạt. Hai bộ test hợp đồng vẫn đạt 5/5 mỗi bộ.
- Với dữ liệu mẫu, **Ứng tuyển vào đội** mở hộp thoại trên bài Nova. Nút gửi chuyển sang hộp thoại thành công, rồi **Xem ứng tuyển của tôi** mở đúng lịch sử với đơn **Chờ phản hồi**.
- Từ lịch sử, nút **Quay lại** mở **Cá nhân**. Trưởng đội đã đi qua danh sách **Chờ phản hồi / Đã xử lý**, mở hồ sơ, xác nhận ứng viên, trở về màn quản lý có trạng thái **Đã đủ thành viên** rồi thấy đội hình **4/4**.

## Ca kiểm thử issue #9

- **Nguồn dữ liệu.** Expo Go trên Android Emulator 17 dùng mock typed MVP. Bài mới, đội, Search và danh sách đơn dùng cùng dữ liệu trong phiên chạy.
- **Kiểm tra tự động.** `npm run typecheck` và `npm run lint` đạt. `npm run test:discovery-contract` đạt 5/5 và `npm run test:applications-contract` đạt 8/8. Các ca bổ sung kiểm tra giữ ID khi tái sử dụng đề xuất, retry cùng idempotency key, khóa vai trò/số suất sau khi có đơn, đóng đơn đang chờ và lỗi `TEAM_CAPACITY_EXCEEDED` khi tranh suất cuối. HTTP fixture kiểm tra header, payload, method và Problem Details.
- **API tích hợp.** Chế độ `EXPO_PUBLIC_DISCOVERY_SOURCE=api` dùng `GET /v1/competitions`, `GET /v1/me/teams?role=CAPTAIN` và `GET /v1/teams/{teamId}` cùng các endpoint tạo, sửa, đóng và liệt kê bài theo OpenAPI MVP. Kiểm thử với server thật còn chờ API nghiệp vụ và hàm cấp/làm mới token Supabase được truyền vào `ApplicationProviders`.

| Thao tác trên Android | Kết quả |
| --- | --- |
| Tìm `Green`, chọn Green Campus Challenge, tạo đội Green Mobile, xem trước, quay lại form rồi đăng | Bản nháp được giữ. App hiện màn thành công và mở đúng màn quản lý Green Mobile. |
| Sửa vai trò thành Mobile Designer Lead, mở xác nhận rồi đóng bài | Tên mới hiển thị, bài chuyển sang Đã đóng tuyển, hạn mức tăng từ 1 lên 2 suất. |
| Đăng thêm cho Green Mobile từ màn quản lý | Form chọn đúng đội. Nhập 3 suất bị từ chối, đổi thành 2 suất thì mở được bản xem trước. Bước xác nhận cuối còn chờ vì phiên kiểm thử Android dừng trước khi gửi. |
| Đề xuất mới và kiểm tra xuất hiện trong Tìm kiếm → Đội | Ca Android còn chờ. Ca contract đã xác nhận bài xuất hiện ở luồng tìm đội với cùng ID cuộc thi đang chờ, trong khi danh mục chỉ trả cuộc thi đã xác minh. |

## Ca kiểm thử issue #12

Expo Router chuyển ID từ bài tuyển, hồ sơ, đội hình và thông báo sang feature messaging. Với bản dev mặc định, mock dùng DTO sinh từ MVP và chia sẻ dữ liệu đội hình, đơn ứng tuyển và hai vai trò demo. Mở **Trang chủ → Tin nhắn** để xem hội thoại và yêu cầu đã nhận hoặc đã gửi. Bản dev với `EXPO_PUBLIC_DISCOVERY_SOURCE=api` và bản phát hành gọi REST theo `EXPO_PUBLIC_API_URL`.

Ứng dụng tải tin khi mở hội thoại, mỗi 5 giây khi màn hình có focus và app ở foreground, và khi app trở lại foreground. Khi có khoảng trống giữa hai lần đồng bộ, ViewModel duyệt cursor đến mốc đã tải và gộp theo ID. Thử gửi lại sau lỗi kết nối dùng cùng key và payload trong cửa sổ 24 giờ. Khi API thu hồi quyền, màn chat bỏ lịch sử trong bộ nhớ. Thao tác đánh dấu thông báo đã đọc chạy độc lập với việc mở đích.

| Kiểm tra | Kết quả |
| --- | --- |
| `npm run typecheck` | Đạt |
| `npm run lint` | Đạt |
| `npm run test:discovery-contract` | 5/5 |
| `npm run test:applications-contract` | 12/12, gồm bốn ca mới cho chat, thông báo, HTTP và đồng bộ qua nhiều trang |

Đã đối chiếu các route chat với controller upstream Multition API tại `f7f29e2`. Bản đó có endpoint yêu cầu chat, hội thoại và tin nhắn. Hai endpoint hộp thông báo `GET /v1/notifications` và `PATCH /v1/notifications/{notificationId}` vẫn cần runtime bàn giao. Tích hợp với hệ thống dùng phiên Supabase qua `ApplicationProviders` cần bản mobile có OAuth và tài khoản kiểm thử.

### Thao tác Android

| Thao tác | Kết quả đã kiểm chứng |
| --- | --- |
| Mở Tin nhắn, nhận yêu cầu và chấp nhận. Mở hội thoại riêng và kiểm tra lời mở đầu. | Contract đạt, tạo một hội thoại và một bản sao lời mở đầu. Android chờ xác nhận. |
| Gửi tin, mất phản hồi rồi chọn **Thử lại**. Đưa app xuống nền rồi mở lại. | Contract đạt cho replay cùng key, chỉ có một tin và một thông báo. Đồng bộ qua nhiều trang đã qua test. Foreground trên Android chờ xác nhận. |
| Từ thông báo tin nhắn, mở chat đội. Rời đội rồi mở lại thông báo. | Contract đạt, đích trả 404 cho đọc và gửi, thông báo vẫn đánh dấu đã đọc được. Giao diện thu hồi lịch sử trên Android chờ xác nhận. |
| Mở thông báo yêu cầu chat hoặc đơn ứng tuyển và quay lại bộ lọc **Chưa đọc**. | HTTP contract đạt cho GET và PATCH của thông báo. Điều hướng và trạng thái bộ lọc trên Android chờ xác nhận. |

## Ca kiểm thử issue #8

Ở bản phát triển, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=mock` để bắt đầu bằng tài khoản ứng viên chưa có hồ sơ. Hồ sơ, CV và quyền chia sẻ mẫu dùng chung trạng thái trong phiên chạy. Mục **Cá nhân** cho phép đổi vai ứng viên/trưởng đội và mô phỏng mất phản hồi sau thao tác ghi, kể cả upload CV.

Để chạy với API thật, dùng development build hoặc APK có scheme `multition`, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=api`, `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SUPABASE_URL` và `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Supabase cần cho phép redirect `multition://auth-callback`. `GET /v1/me` quyết định vào onboarding hay Home. Hồ sơ dùng `PUT /v1/me/profile` và `GET /v1/profiles/{userId}`. CV cá nhân dùng nhóm endpoint `/v1/me/cv`; chia sẻ và link cho trưởng đội lấy qua từng đơn ứng tuyển. API đang triển khai theo [issue #9](https://github.com/Multition/multition-api/issues/9). Kiểm thử tích hợp thật cần môi trường có đủ endpoint, cấu hình Supabase và tài khoản hai vai.

Bản MVP chỉ hiện các giá trị lĩnh vực có trong `Category`. Lịch rảnh lưu hình thức và khoảng giờ mỗi tuần. Bằng chứng lưu liên kết HTTPS và nội dung mô tả theo contract. Figma có thêm trường ảnh minh họa và lựa chọn quyền riêng tư chưa có trường tương ứng trong contract.

Kết quả xác minh

- `npm run typecheck` và `npm run lint` đều đạt.
- `npm run test:applications-contract` đạt 14/14. Ca mới kiểm tra multipart, khóa thử lại, chia sẻ theo đơn và thu hồi sau khi thay CV hoặc xử lý đơn. `npm run test:discovery-contract` đạt 5/5.

| Thao tác trên Android Emulator, Expo Go SDK 57 | Kết quả |
| --- | --- |
| Chọn Công nghệ, nhấn Bỏ qua, nhập tên và lưu | Đã thấy lựa chọn được đánh dấu, chuyển sang thiết lập hồ sơ, về Home và đọc lại tên trong Cá nhân. |
| Chỉnh trường học thành HCMUT, lưu và quay về Cá nhân | Đã thấy hộp thoại lưu thành công và giá trị HCMUT trên hồ sơ. |
| Chọn PDF vượt 5.000.000 byte | App hiện lỗi giới hạn và giữ trạng thái CV hiện tại. |
| Chọn PDF hợp lệ, tải lên mock và mở CV | Thấy tên tệp trong CV hiện tại. Android mở trình xem PDF. |
| Nộp đơn Spark có chọn chia sẻ CV rồi thu hồi trong Theo dõi đơn | Đơn được gửi, màn theo dõi hiển thị đã chia sẻ, sau thu hồi chuyển sang chưa chia sẻ và có thể cấp lại quyền. |

## Ca kiểm thử issue #10

Màn admin dùng Expo Router (`activity/admin`, `activity/admin-review`) và MVVM trong
`src/features/admin`. Tái sử dụng Page, Panel, Button, Badge và các trạng thái truy vấn của app.

- Hiện menu **Cá nhân → Đề xuất cuộc thi** khi `GET /v1/me.canModerateCompetitions` là true.
  Route trực tiếp cũng kiểm tra quyền; API vẫn quyết định quyền ở mỗi request.
- Hàng chờ có phân trang, loading, empty, lỗi và thử lại. Chi tiết cho mở nguồn HTTPS,
  chỉnh tên/ban tổ chức/URL/hạn đăng ký/nổi bật, VERIFY, UPDATE, tìm đích VERIFIED để MERGE và REJECT có lý do.
- Gộp gửi `closeConflictingTeams: false` trước. Chỉ sau lỗi `COMPETITION_MERGE_CONFLICT`
  và thao tác xác nhận riêng mới gửi true. Contract chưa có danh sách đội xung đột,
  nên màn hình giải thích hậu quả chung, không bịa tên/số lượng đội như dữ liệu cố định trong prototype.
- Sau quyết định, mock dùng chung cập nhật cuộc thi, bài, đơn và thông báo.
  Màn dữ liệu tải lại khi focus/foreground. Xác minh giữ competitionId;
  gộp giữ post/application ID; từ chối giữ lịch sử và đóng đúng các đơn đang chờ.
- 403, 401, 404, quyết định đã được xử lý, URL trùng, validation và mất mạng có thông báo.
  Mutation khóa bấm lặp; gửi lại cùng quyết định dùng tính idempotent của endpoint.

### Chạy dữ liệu mẫu và API thật

Development mặc định dùng mock typed. Hoàn tất hồ sơ mẫu, vào **Cá nhân → Đổi sang admin mẫu**,
đợi menu **Đề xuất cuộc thi**, rồi mở đề xuất **Đổi mới sáng tạo trẻ / Spark**.
Tắt vai trò admin mẫu để kiểm tra quyền. Reload toàn app khởi tạo lại kho dữ liệu mẫu.

Để dùng API thật, đặt `EXPO_PUBLIC_DISCOVERY_SOURCE=api` và `EXPO_PUBLIC_API_URL` tới môi trường
đã triển khai, khởi động lại Expo, đăng nhập tài khoản được backend cấp quyền admin.
Release luôn dùng API thật; không tự chuyển sang mock khi lỗi API. Adapter gửi Bearer token,
refresh 401 tối đa một lần qua session hiện có và gọi đúng:

- `GET /v1/admin/competitions?cursor=...`
- `GET /v1/admin/competitions/{competitionId}`
- `PATCH /v1/admin/competitions/{competitionId}` với union `CompetitionReviewInput`.

Checkout API local còn nền bootstrap; phiên này **chưa kiểm thử với API triển khai thật**.


| Kiểm tra | Kết quả |
| --- | --- |
| `npm run typecheck` | PASS; sinh lại `.expo/types/router.d.ts` bằng generator Expo sau khi thêm route, không ép kiểu route |
| `npm run lint` | PASS, không lỗi/cảnh báo |
| `npm run test:admin-contract` | 9/9 PASS: quyền, HTTP/refresh, VERIFY/UPDATE, replay/mất phản hồi, URL trùng, tranh chấp, MERGE thường và xung đột, đóng chọn lọc, REJECT |
| `npm run test:applications-contract` | 14/14 PASS, gồm hồi quy đăng đề xuất cùng URL |
| `npm run test:discovery-contract` | 5/5 PASS |
| Thao tác Android | CHƯA CHẠY: `adb devices` không có thiết bị; yêu cầu mở Pixel 4 bị từ chối |
| Thao tác web / so sánh giao diện render | CHƯA CHẠY: yêu cầu chạy Expo dev server bị từ chối; chưa có screenshot app làm bằng chứng |

Các test HTTP ở trên giả lập response tại transport; không phải bằng chứng tích hợp backend.
Figma đã đọc được context, screenshot và interaction; font/icon native dùng component có sẵn,
chưa thể kết luận độ khớp hình ảnh khi chưa chạy UI.