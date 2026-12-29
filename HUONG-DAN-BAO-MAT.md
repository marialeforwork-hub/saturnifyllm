# Bật đăng nhập thật cho SATurnify

Làm đúng thứ tự, mất khoảng 15 phút. Chọn lúc không có học sinh đang làm bài, vì từ bước 3 tới bước 5
các em chưa vào được.

## 1. Bật Authentication
Firebase Console > dự án **saturnifyllm** > **Authentication** > Get started > **Email/Password** > bật > Save.

## 2. Tạo tài khoản giáo viên
Authentication > **Users** > Add user: nhập email của bạn và một mật khẩu mạnh. Đừng dùng lại mã admin cũ.

## 3. Đưa code mới lên
Gộp (Merge) pull request bảo mật trên GitHub, đợi 1 đến 2 phút cho trang cập nhật.

## 4. Dán quy tắc bảo vệ dữ liệu
1. Firestore Database > **Rules**. Copy phần đang có, lưu ra một chỗ để cần thì dán lại.
2. Dán toàn bộ nội dung file `firestore.rules`.
3. Đổi `DOI-THANH-EMAIL-ADMIN@example.com` thành đúng email ở bước 2, viết thường. Chỉ đổi trong Firebase Console,
   không cần đưa email lên GitHub.
4. Bấm **Publish**.

Chưa làm bước này thì dữ liệu vẫn mở cho người lạ, dù trang đã có ô đăng nhập.

## 5. Bật mã cho học sinh
1. Mở `admin.html`, đăng nhập bằng email và mật khẩu ở bước 2.
2. Bảng **Mã đăng nhập của học sinh** hiện sẵn các em đã từng làm bài. Bấm **Giữ mã cũ cho tất cả** để các em
   vào bằng mã như trước, hoặc bấm **Cấp mã khác** ở từng em. Bài làm và lịch sử vẫn giữ nguyên.
3. Em nào chưa có trong bảng thì gõ tên, gõ mã muốn đặt (bỏ trống thì máy tự tạo) rồi bấm **Thêm học sinh**.
4. Cột **Quyền** đổi được ngay: Math và Reading, chỉ Math, hoặc chỉ Reading. **Khóa** thì chặn đăng nhập và giữ bài làm.
   **Xóa** thì mất cả tài khoản lẫn bài làm.
5. Quên mã của em nào thì bấm **Xem mã**. Mã chỉ được lưu sau khi đã dán quy tắc ở bước 4.

## Kiểm tra lại
- Mở `admin.html` trong cửa sổ ẩn danh: phải thấy ô đăng nhập, không thấy dữ liệu.
- Thử một mã bịa ở trang học sinh: phải báo sai.
- Vào bằng mã của một em, làm một câu, bấm Kiểm tra: trang giáo viên phải thấy kết quả.

Có trục trặc thì dán lại quy tắc cũ ở bước 4 và Revert pull request trên GitHub, trang sẽ chạy như trước.

## Cần biết
- Điểm do trình duyệt của học sinh gửi lên, nên em nào rành kỹ thuật vẫn có thể sửa điểm của chính mình.
  Các em không xem hay sửa được bài của người khác.
- Đáp án nằm trong file đề nên xem được bằng công cụ của trình duyệt. Muốn chặn hẳn thì phải chấm trên máy chủ.
- Tên và mã cũ vẫn còn trong lịch sử công khai của repo. Em nào giữ mã cũ thì người tìm được mã đó cũng vào được
  tài khoản của em. Muốn chắc hơn thì bấm **Đổi mã**.
