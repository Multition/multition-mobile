# Khai báo hỗ trợ AI

Codex hỗ trợ cụ thể hóa MVVM theo feature và soạn cấu hình phát hành Android trong `app.json`, `eas.json` và `.github/workflows/android-release.yml`. Codex cũng bổ sung kiểm tra URL API trong `src/lib/api.ts` và đồng bộ snapshot OpenAPI.

Trong issue #6, Codex đối chiếu OpenAPI, prototype Figma và các ảnh tham chiếu trong repo web. Kết quả kiểm tra nằm trong [README](README.md#ca-kiểm-thử-issue-6).

Codex rà lại hợp đồng MVP, sửa dữ liệu mẫu và thêm ca kiểm tra DTO, URL, cursor và Problem Details tại điểm gọi HTTP.

Nhóm đã chọn React Native và MVVM. Người phụ trách cần ghi phần đã tự hiện thực, kết quả kiểm chứng APK và mức đóng góp cuối cùng theo mục 5 của Assignment 3 sau khi review PR.

Trong issue #11, Codex nối lớp HTTP theo MVP, và viết dữ liệu mô phỏng cùng ca kiểm thử cho retry, tranh suất cuối và thu hồi quyền. Kết quả xác minh được ghi trong [README](README.md#ca-kiểm-thử-issue-11). Phiên đăng nhập và môi trường API nghiệp vụ thuộc phần bàn giao của nhóm.
