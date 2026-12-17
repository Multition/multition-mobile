import { ApiError } from '@/lib/api';

export function profileError(cause: unknown) {
  if (!(cause instanceof ApiError)) return 'Chưa nhận được phản hồi. Kiểm tra kết nối rồi thử lại.';
  if (cause.code === 'CV_NOT_CURRENT') return 'CV đã thay đổi. Hãy chọn lại tệp sau khi kiểm tra CV hiện hành.';
  if (cause.code === 'REQUEST_IN_PROGRESS') return 'Yêu cầu đang được xử lý. Hãy chờ một lát rồi thử lại.';
  if (cause.status === 404) return 'Dữ liệu chưa khả dụng. Vui lòng thử lại sau.';
  if (cause.status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
  if (cause.status === 403) return 'Tài khoản hiện tại chưa có quyền thực hiện thao tác này.';
  if (cause.status === 413) return 'CV phải có dung lượng tối đa 5 MB.';
  if (cause.status === 415) return 'Hãy chọn một tệp PDF hợp lệ.';
  if (cause.status === 422) return 'Thông tin chưa hợp lệ. Hãy kiểm tra các trường trên màn hình.';
  if (cause.status === 429) return 'Có quá nhiều yêu cầu. Hãy chờ một lát rồi thử lại.';
  return 'Không thể hoàn tất thao tác. Vui lòng thử lại.';
}
