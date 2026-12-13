# Multition Mobile

## Đọc trước khi làm issue

1. Đọc `../multition-docs/development/assignment-3-handoff.md` và `../multition-docs/architecture/assignment-3.md`. Nếu chỉ mở repo mobile, dùng [tài liệu bàn giao](https://github.com/Multition/multition-docs/blob/main/development/assignment-3-handoff.md).
2. Dùng [Figma prototype](https://www.figma.com/design/ENZdffcHP6mCAMzyCR0hgQ/Multition-Figma-Prototype?node-id=41751-4) để đối chiếu UI và điều hướng. Đọc `../multition-api/openapi/MVP-CONTRACT.md` cho nghiệp vụ và `mvp-v1.yaml` cùng thư mục cho HTTP.
3. Dùng [kiểu API nghiệp vụ](src/types/generated/mvp-v1.d.ts) cho mock và tích hợp. `core-api.d.ts` phản ánh API runtime hiện tại. Các tệp kiểu được sinh từ repo API.

## Phạm vi trong repo

- **Trung** phụ trách code mobile. Issue đầu là Home, Search và mở chi tiết bài tuyển từ cuộc thi. Có thể bắt đầu bằng dữ liệu mẫu theo contract trong lúc chờ API của Hoàng.
- Dùng React Native, Expo Router và MVVM theo feature. Route nhận tham số và điều hướng. ViewModel điều phối query, mutation và trạng thái UI. Gọi REST qua API client. OAuth/session do Bảo Anh bàn giao.
- Với Home/Search, kiểm tra đúng ID cuộc thi và cách mở bài tuyển. Với luồng tích hợp, xử lý loading, rỗng, lỗi, thử lại và giữ ngữ cảnh khi quay lại app. Dữ liệu mô phỏng chỉ phục vụ phát triển và kiểm thử màn hình.

## Kiểm tra trước khi bàn giao

Chạy `npm run typecheck` và `npm run lint`. Kiểm tra điều hướng và trạng thái UI trên Android, ghi rõ màn hình đang dùng API thật hay mock. Với lỗi hoặc payload chưa có trong contract, báo lại Bảo Anh và Hoàng để chốt. Ghi phần hỗ trợ AI đáng kể trong [AI_ASSISTANCE.md](AI_ASSISTANCE.md).
