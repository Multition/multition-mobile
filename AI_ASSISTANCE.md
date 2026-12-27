# Khai báo hỗ trợ AI

## Tuyên bố Assignment 3

Số hạng mục theo bản khai báo v1 của nhóm Cyberware. Nhật ký bên dưới ghi phạm vi mã nguồn và kiểm chứng của repo. [Khai báo toàn nhóm](https://github.com/Multition/multition-docs/blob/main/AI_ASSISTANCE.md)

| Hạng mục | Công cụ và mức | Đóng góp của AI | Người phụ trách và phần xác minh |
| --- | --- | --- | --- |
| 1. Kiến trúc và nghiệp vụ | Codex — L1 | Gợi ý kiến trúc và điều chỉnh một số luồng. | Cả nhóm thảo luận, chốt stack, kiến trúc, tính năng, luồng MVP và hướng mở rộng. |
| 2. Hợp đồng API | Codex — L2 | Dựng khung backend, soạn một phần hợp đồng và hỗ trợ đồng bộ snapshot. | Bảo Anh điều phối tích hợp. Nhóm đối chiếu nghiệp vụ, phản hồi API và kiểu dữ liệu mobile. |
| 4. Đăng nhập và phiên | Codex — L1 | Hỗ trợ xác thực, phân quyền, Google OAuth và lưu phiên. | Bảo Anh cấu hình và tích hợp. Nhóm thử đăng nhập, đăng xuất, làm mới và giữ phiên khi nâng cấp APK. |
| 5. Khám phá và tìm kiếm | OpenCode (OpenAI), Codex — L2 | Soạn một phần API và kiểm thử, hỗ trợ đối chiếu UI với thiết kế. | Hoàng chọn giải pháp, hoàn thiện API và kiểm tra ca thiếu hồ sơ. Trung làm UI. Bảo Anh tích hợp. Nhóm kiểm tra dữ liệu trên APK. |
| 6. Đăng tuyển, xét đơn và đội | OpenCode (OpenAI), Codex — L2 | Hỗ trợ xử lý bài, đơn, thành viên, biểu mẫu và các ca kiểm thử quyền, gửi lại, tranh suất cuối. | Hoàng chốt quy tắc, cung cấp mã mẫu, thử đăng bằng phiên thật và rà cấu trúc xét đơn. Trung làm luồng mobile. Bảo Anh tích hợp. Nhóm thử giao dịch và UI với dữ liệu mẫu. |
| 7. Quản trị cuộc thi | OpenCode (OpenAI), Codex — L2 | Soạn một phần API duyệt và gộp, hỗ trợ phân quyền và kiểm thử mobile. | Hoàng xác định quy tắc. Trung làm màn quản trị. Bảo Anh tích hợp. Nhóm thử xác minh, sửa, từ chối và gộp trên dữ liệu thử. |
| 8. Chat và thông báo | Claude Code (Opus), Codex — L2 | Soạn backend và kiểm thử, hỗ trợ tích hợp, đồng bộ và gửi lại tin nhắn. | Quốc rà thiết kế, chạy lại test và thử API thông báo. Trung làm luồng mobile. Bảo Anh tích hợp. Nhóm thử gửi lại, mở thông báo và thu hồi quyền chat. |
| 9. Hồ sơ và CV riêng tư | OpenCode (OpenAI), Codex — L2 | Hỗ trợ API lưu và chia sẻ CV, UI, sửa lỗi PDF và hướng dẫn xác minh kho. | Hoàng thiết kế cách lưu tệp, xử lý lỗi và thu hồi quyền. Trung làm UI. Bảo Anh tích hợp, cấu hình kho. Nhóm ghi nhận thử quyền và tải lên, tải xuống, xóa PDF tổng hợp trên môi trường thật. |
| 10. Hạ tầng, phát hành và giám sát | Codex — L1 | Soạn cấu hình build, triển khai và giám sát, hỗ trợ viết hướng dẫn vận hành và khôi phục. | Bảo Anh chọn môi trường, rà cấu hình và tổ chức phát hành. Nhóm xác nhận API chạy và APK nâng cấp, giữ phiên, tải dữ liệu trên Android 13. |
| 12. Kịch bản dùng thử và phân tích phản hồi | Không dùng AI — L0 | Không có trong hoạt động đánh giá ban đầu. | Trung tổ chức đợt dùng thử. Bảo Anh chuẩn bị bản phát hành và giám sát. [Kết quả APK 0.1.2 và kiểm chứng lại](https://github.com/Multition/multition-docs/blob/main/development/assignment-3-pilot.md) |

## Nhật ký hỗ trợ theo đợt

Sau phản hồi khi thử APK 0.1.2, Codex hỗ trợ điều chỉnh stack Thông báo, nút xác nhận, bộ lọc Home, nhập chat và badge chưa đọc. Codex đồng bộ hợp đồng API và cập nhật ca kiểm thử mobile. Nhóm phụ trách xác nhận lại các thao tác trên APK phát hành tiếp theo.

Codex hỗ trợ cụ thể hóa MVVM theo feature và soạn cấu hình phát hành Android trong `app.json`, `eas.json` và `.github/workflows/android-release.yml`. Codex cũng bổ sung kiểm tra URL API trong `src/lib/api.ts` và đồng bộ snapshot OpenAPI.

Trong issue #6, Codex đối chiếu OpenAPI, prototype Figma và các ảnh tham chiếu trong repo web. Kết quả kiểm tra nằm trong [README](README.md#ca-kiểm-thử-issue-6).

Codex rà lại hợp đồng MVP, sửa dữ liệu mẫu và thêm ca kiểm tra DTO, URL, cursor và Problem Details tại điểm gọi HTTP.

Codex hỗ trợ hiện thực luồng Google OAuth qua Supabase PKCE trong `src/features/auth/`, lưu phiên bằng SecureStore, nhận callback native và chuẩn bị hàm gọi API có xác thực. Bảo Anh phụ trách review và kiểm chứng trên APK với project Supabase của nhóm. Trung tiếp tục hiện thực UI nghiệp vụ theo Figma.

Codex tạo bản đầu cấu hình Expo/Sentry và tracking lỗi mạng hoặc HTTP 5xx cho API client (`app.config.ts`, `metro.config.js`, `src/lib/monitoring.ts`, `src/lib/api.ts`). Bảo Anh phụ trách review dữ liệu gửi đi, cấu hình project giám sát và kiểm chứng event trên APK trong pilot.

Codex ghép điều hướng Home/Search với Google OAuth, Sentry và HTTP client dùng chung. Bảo Anh phụ trách rà soát luồng đăng nhập, kiểm tra Bearer trên các endpoint đọc và đối chiếu kết quả chạy Android.

Nhóm đã chọn React Native và MVVM. Người phụ trách cần ghi phần đã tự hiện thực, kết quả kiểm chứng APK và mức đóng góp cuối cùng theo mục 5 của Assignment 3 sau khi review PR.

Trong issue #11, Codex nối lớp HTTP theo MVP, và viết dữ liệu mô phỏng cùng ca kiểm thử cho retry, tranh suất cuối và thu hồi quyền. Kết quả xác minh được ghi trong [README](README.md#ca-kiểm-thử-issue-11). Phiên đăng nhập và môi trường API nghiệp vụ thuộc phần bàn giao của nhóm.

Codex ghép ứng tuyển và khu vực Cá nhân vào điều hướng có xác thực, đồng thời dùng lại cơ chế HTTP và refresh phiên của Home/Search.

Trong issue #9, Codex đối chiếu prototype với OpenAPI, hiện thực form đăng tuyển và đề xuất, màn xem trước và quản lý vòng đời bài. Codex dùng các kiểu MVP trong lớp HTTP và mock dùng chung với Search, bổ sung ca kiểm tra giữ ID, retry, quyền trưởng đội và tranh suất. Bằng chứng kiểm thử nằm trong [README](README.md#ca-kiểm-thử-issue-9). Trung xác nhận phần triển khai và mức đóng góp cuối cùng khi review.

Codex ghép đăng tuyển, đề xuất cuộc thi và quản lý bài vào cùng nhóm route đã xác thực, giữ bộ dữ liệu mẫu dùng chung giữa các luồng.

Trong issue #12, Codex đối chiếu Figma, OpenAPI và controller chat upstream, kiểm tra màn hình và ViewModel chat/thông báo, mock typed, lớp REST và các ca contract về retry, thu hồi quyền và cursor. Kết quả xác minh nằm trong [README](README.md#ca-kiểm-thử-issue-12).

Codex hỗ trợ tích hợp các route chat và thông báo vào nhóm tab đã xác thực, giữ phiên Supabase và Sentry. Luồng nhắn từ bài tuyển dùng thông tin trưởng đội trong response của bài tuyển. Codex kiểm tra bằng client HTTP và emulator, đồng thời sửa bố cục màn chat để bàn phím Android không che nút gửi. Bảo Anh rà soát kết quả tích hợp.

Trong PR #26, Trung hiện thực các màn onboarding, chỉnh hồ sơ và minh chứng, CV riêng tư và chia sẻ CV theo đơn. Codex hỗ trợ tích hợp với điều hướng, OAuth, Sentry và HTTP client trên `main`, đồng thời kiểm tra multipart, retry và việc thu hồi quyền CV theo hợp đồng. [Kết quả và cách chạy thử](README.md#hồ-sơ-và-cv-riêng-tư)

Trong PR #27, Trung hiện thực luồng duyệt đề xuất cuộc thi. Codex hỗ trợ xử lý xung đột với PR #26, nối điều hướng theo quyền, kiểm tra chỉnh sửa và gộp cuộc thi, đồng thời đưa bộ test admin vào CI. [Cách chạy thử](README.md#quản-trị-cuộc-thi)

Sau khi nhóm phát hiện lỗi tải CV trên APK Android, Codex đối chiếu log production với bộ gửi request của Expo và sửa cách mã hóa multipart cho PDF trên thiết bị. Ca kiểm thử kiểm tra tên tệp UTF-8, MIME type và nội dung PDF ở lớp HTTP.

Trong đợt hoàn thiện UI trước phát hành, Codex rà APK 0.1.1 trên Android và đối chiếu bố cục danh sách cuộc thi, thanh tiêu đề và mục tài khoản với Mobbin. Codex hỗ trợ chỉnh Home, thẻ cuộc thi, biểu mẫu tuyển đội, nhãn ứng tuyển và các trạng thái trống. Nút đăng nhập dùng biểu tượng và font từ [hướng dẫn nhận diện của Google](https://developers.google.com/identity/branding-guidelines).

Codex đối chiếu luồng chọn ngày và bố cục thanh tiêu đề với Mobbin, sau đó hỗ trợ thay trường nhập ngày bằng bộ chọn lịch trong luồng đăng tuyển và chỉnh cuộc thi. Cách tính ngày hết hạn theo giờ Việt Nam được kiểm tra qua các múi giờ. Home dùng cùng biểu tượng tin nhắn với hộp thư.

Trong đợt rà giao diện trước phát hành, Codex hỗ trợ đặt lỗi ngay cạnh ô nhập, giới hạn bộ chọn số suất và lưu bản nháp tuyển dụng trên thiết bị. Codex cũng chỉnh luồng ứng tuyển để đưa lời nhắn và CV vào cùng một form, giữ danh sách khi làm mới Home và Search, rút gọn hồ sơ ban đầu và bổ sung thời gian tin nhắn cuối.

Codex đối chiếu prototype và hướng dẫn tiếp cận Android để làm rõ nút Tin nhắn, trạng thái chọn, lỗi nhập liệu và điều hướng khi mở bàn phím. Đợt chỉnh sửa cũng đồng bộ cách trình bày bài tuyển, màn ứng tuyển, hồ sơ và các biểu mẫu quản trị. Kiểm tra trên máy ảo Android với dữ liệu mẫu, gồm thanh điều hướng và onboarding ở cỡ chữ 150%.

Codex sửa điều hướng chi tiết để quay về đúng màn nguồn và giữ từ khóa Tìm kiếm. Khi mất phản hồi gửi chat, ứng dụng thử lại một lần bằng cùng khóa idempotency để xác nhận tin đã lưu. Codex cũng sửa nhãn số suất và vùng chạm bộ lọc Trang chủ. Đã kiểm tra với dữ liệu mẫu trên Pixel và Android 13, gồm nộp lại từ thông báo bị loại và gửi chat bằng Gboard. Typecheck, lint và 32 ca kiểm thử hợp đồng API đều đạt.

## Sau pilot · thay đổi local

Codex hỗ trợ sửa Back trên tab Đăng tuyển, giới hạn lịch theo hạn chính thức, đồng bộ sở thích với dữ liệu mẫu, tìm hội thoại qua nhiều trang, kiểm tra khả năng nhìn thấy tin mới và tách thẻ lỗi Sentry. Typecheck, lint và 37 ca kiểm thử đạt. Đã thử Back, vuốt cạnh và lịch trên Android 13 bằng Expo Go với dữ liệu mẫu. Đây là thay đổi sau APK 0.1.3.

### Phase 1 và 2 · bản local sau pilot

Codex hỗ trợ tích hợp vuốt Back trên iOS, tách luồng tải PDF dùng chung giữa hồ sơ và ứng tuyển, xử lý mất phản hồi khi đăng bài và giữ các trường đang sửa khi cập nhật hạn cuộc thi. Các điều chỉnh khác gồm tải lại khi quay về màn hình, thông báo lỗi đồng bộ, nhập liệu, cỡ chữ lớn và kiểm tra phiên theo tài khoản.

- Typecheck, lint và 40 kiểm thử Node đạt. Các ca mới kiểm tra việc giữ nội dung sửa khi hạn thay đổi và cách xử lý phiên khi đăng xuất hoặc đổi tài khoản giữa lúc làm mới token.
- Android 13, Expo Go 57, dữ liệu mẫu. Đã kiểm tra chọn PDF từ Downloads khi đang viết đơn, giữ lời nhắn, tự chọn chia sẻ CV, gửi và xem đơn. Đã thử nhận yêu cầu chat, gửi liên tiếp hai tin với bàn phím mở, kiểm tra số chưa đọc, Back về danh sách thông báo và giữ từ khóa tìm kiếm. Đã thử màn hình 900 × 1850 với cỡ chữ 150%.
- iPhone 17 Simulator, iOS 26.5, Expo Go 57, dữ liệu mẫu. XCUITest tạm kiểm tra mở chi tiết cuộc thi, vuốt giữa màn hình giữ nguyên trang và vuốt từ cạnh trái về Trang chủ.
- Chưa mô phỏng đồng thời mất phản hồi và lỗi ghi nháp trên thiết bị. Kiểm thử hạn mới dùng dữ liệu mẫu. Chưa kiểm tra lại với OAuth thật, R2, thiết bị iPhone vật lý hoặc bản cài đặt phát hành.

### Phase 3 · kiểm tra monitoring

Codex bổ sung kiểm thử HTTP client và cấu hình Sentry với SDK giả lập. Ca thử đối chiếu request ID trên phản hồi 503, kiểm tra loại bỏ dữ liệu riêng tư, phân biệt lỗi mạng với hủy yêu cầu và HTTP 422. Đã chạy typecheck, lint và 42 ca kiểm thử Node. Không gửi sự kiện lên Sentry thật.

### Phase 4 và 5 · xác minh bản demo Android nội bộ

- Codex cập nhật số phiên bản ứng dụng lên 0.1.4 (5), chạy typecheck, lint và 42 kiểm thử Node. Build APK nội bộ bằng EAS Local với cấu hình release. Chữ ký APK trùng chứng chỉ bản pilot 0.1.3 (4). Expo Doctor đạt 19/21 kiểm tra, còn cảnh báo về khai báo trực tiếp expo-modules-core và chênh lệch phiên bản vá của 10 gói.
- Trên bản sao máy ảo Android 13, cài nâng cấp giữ phiên đăng nhập, mở được Trang chủ với dữ liệu API pilot và chọn cuộc thi trong biểu mẫu đăng tuyển. Trên bản sao Pixel 10a API 37, cài mới mở được màn hình đăng nhập. Chưa hoàn tất một phiên OAuth mới trên APK này.
- Kiểm tra riêng lớp lưu trữ R2 từ backend bằng PDF tổng hợp, đọc lại qua URL ký và xác minh tệp đã xóa. Luồng hai tài khoản được thử qua HTTP với PostgreSQL cục bộ và xác thực giả lập trên cả mã API pilot lẫn mã đang phát triển. Chưa kiểm thử xuyên suốt tải CV từ APK lên R2 hoặc gửi đơn bằng hai tài khoản thật. Không đăng bài thử, không phát hành công khai và không triển khai API mới.

### 0.1.5 · Ứng tuyển lại

Codex cập nhật trạng thái chi tiết bài sau khi rút đơn, liên kết từ lịch sử và nút Ứng tuyển lại theo quyền API trả về. Đồng bộ mock và kiểm tra đơn mới không tự chia sẻ lại CV, gửi lặp không tạo bản sao và đơn bị từ chối vẫn chặn nộp lại. Typecheck, lint và 42 ca kiểm thử Node đã qua.
