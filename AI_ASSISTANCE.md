# Khai báo hỗ trợ AI

Codex hỗ trợ cụ thể hóa MVVM theo feature và soạn cấu hình phát hành Android trong `app.json`, `eas.json` và `.github/workflows/android-release.yml`. Codex cũng bổ sung kiểm tra URL API trong `src/lib/api.ts` và đồng bộ snapshot OpenAPI.

Trong issue #6, Codex đối chiếu OpenAPI, prototype Figma và các ảnh tham chiếu trong repo web. Kết quả kiểm tra nằm trong [README](README.md#ca-kiểm-thử-issue-6).

Codex rà lại hợp đồng MVP, sửa dữ liệu mẫu và thêm ca kiểm tra DTO, URL, cursor và Problem Details tại điểm gọi HTTP.

Nhóm đã chọn React Native và MVVM. Người phụ trách cần ghi phần đã tự hiện thực, kết quả kiểm chứng APK và mức đóng góp cuối cùng theo mục 5 của Assignment 3 sau khi review PR.

Trong issue #11, Codex nối lớp HTTP theo MVP, và viết dữ liệu mô phỏng cùng ca kiểm thử cho retry, tranh suất cuối và thu hồi quyền. Kết quả xác minh được ghi trong [README](README.md#ca-kiểm-thử-issue-11). Phiên đăng nhập và môi trường API nghiệp vụ thuộc phần bàn giao của nhóm.

Trong issue #9, Codex đối chiếu prototype với OpenAPI, hiện thực form đăng tuyển và đề xuất, màn xem trước và quản lý vòng đời bài. Codex dùng các kiểu MVP trong lớp HTTP và mock dùng chung với Search, bổ sung ca kiểm tra giữ ID, retry, quyền trưởng đội và tranh suất. Bằng chứng kiểm thử nằm trong [README](README.md#ca-kiểm-thử-issue-9).

Trong issue #12, Codex đối chiếu Figma, OpenAPI và controller chat upstream, kiểm tra màn hình và ViewModel chat/thông báo, mock typed, lớp REST và các ca contract về retry, thu hồi quyền và cursor. Kết quả xác minh nằm trong [README](README.md#ca-kiểm-thử-issue-12).

## Issue #8 · Onboarding, hồ sơ năng lực và chia sẻ CV

Tích hợp phiên Google OAuth từ nhánh `origin/feat/google-oauth` của Bảo Anh, bổ sung REST multipart, dữ liệu mẫu dùng chung với ứng tuyển và ca kiểm thử contract. Bằng chứng chạy và các ca Android nằm trong [README](README.md#ca-kiểm-thử-issue-8).

## Issue #10 · Admin xác minh cuộc thi

Codex mock dùng chung với cuộc thi/bài/đơn/thông báo,
kiểm tra quyền và các ca contract; bổ sung refresh khi quay lại Home/Search.
Kết quả typecheck, lint và test cùng giới hạn kiểm chứng nằm ở README mục issue #10.
