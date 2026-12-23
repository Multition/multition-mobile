# Khai báo hỗ trợ AI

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
