# Khai báo hỗ trợ AI

Codex hỗ trợ cụ thể hóa MVVM theo feature và soạn cấu hình phát hành Android trong `app.json`, `eas.json` và `.github/workflows/android-release.yml`. Codex cũng bổ sung kiểm tra URL API trong `src/lib/api.ts` và đồng bộ snapshot OpenAPI.

Codex hỗ trợ hiện thực luồng Google OAuth qua Supabase PKCE trong `src/features/auth/`, lưu phiên bằng SecureStore, nhận callback native và chuẩn bị hàm gọi API có xác thực. Bảo Anh phụ trách review và kiểm chứng trên APK với project Supabase của nhóm. Trung tiếp tục hiện thực UI nghiệp vụ theo Figma.

Codex tạo bản đầu cấu hình Expo/Sentry và tracking lỗi mạng hoặc HTTP 5xx cho API client (`app.config.ts`, `metro.config.js`, `src/lib/monitoring.ts`, `src/lib/api.ts`). Bảo Anh phụ trách review dữ liệu gửi đi, cấu hình project giám sát và kiểm chứng event trên APK trong pilot.

Nhóm đã chọn React Native và MVVM. Người phụ trách cần ghi phần đã tự hiện thực, kết quả kiểm chứng APK và mức đóng góp cuối cùng theo mục 5 của Assignment 3 sau khi review PR.
