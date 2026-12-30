# SATurnify

Trang luyện SAT, chạy trên GitHub Pages.

## Thêm một đề mới

1. Chép `mau-de.html` thành file mới, ví dụ `de-thang-1.html`.
2. Sửa `<title>`, `<h1>` và danh sách `quizData`. Không cần chép thêm code nào khác.
3. Trong `index.html`, chép một khối `<li class="quiz-item">` rồi đổi `data-title`, `data-storage-key`,
   tên file và tên đề. Xóa `data-total` và `data-document-title` của khối cũ thì trang tự đếm số câu;
   ghi đúng hai mục này vào thì trang chủ mở nhanh hơn.

`data-storage-key` phải khác nhau giữa các đề và không nên đổi sau khi học sinh đã làm, vì tiến độ lưu theo tên này.
Nhóm ALGEBRA chứa các nhóm Basic Arithmetic, Function và các đề riêng có
`data-parent-group="algebra"`.
Nhóm GRAMMAR gồm các đề Grammar, Boundaries và Form Structure and Sense.

### Một câu trong `quizData`

| Trường | Ý nghĩa |
|---|---|
| `id` | Số câu, không trùng trong một đề |
| `passage` | Đoạn văn, để trống nếu không có |
| `question` | Câu hỏi |
| `options` | `{ "A": "...", "B": "..." }`, để `{}` nếu là câu tự điền |
| `correctAnswer` | `"C"`, hoặc giá trị. Nhiều đáp án đúng: `"7 or -7"` |
| `explanation` | Giải thích, không bắt buộc |

Chữ dùng được `<u>`, `<b>`, `<i>`, `<br>`, bảng và ảnh. Công thức viết `\\( ... \\)` hoặc `\\[ ... \\]`.
Câu trắc nghiệm bị trống lựa chọn sẽ hiện thông báo và không tính điểm.

## Real Test 9/2025 Version 1

Đề có bốn module: Reading & Writing câu 1–27 và 28–54, Math câu 55–76 và 77–98.
Làm full có đồng hồ riêng 32 phút cho mỗi module Reading & Writing và 35 phút cho mỗi
module Math; làm từng phần không giới hạn giờ. Thời gian còn lại được lưu trên thiết bị
và tạm dừng khi thoát bài. Đề chỉ có một bộ Module 2 cho mỗi môn.

Real Test 12/2026 Version 1 và Version 2 cũng dùng cách chia và thời gian này. Tên tài liệu gốc
được giữ lại để tương thích với tiến độ đã lưu khi mở file trực tiếp.

## Các file dùng chung

| File | Việc |
|---|---|
| `quiz-app.js` | Dựng câu hỏi, chấm bài, gửi kết quả. Sửa một lần là mọi đề đổi theo |
| `quiz-pager.js` / `.css` | Giao diện từng câu một, thanh công cụ, danh sách câu |
| `quiz-state.js` | Ghi chú, highlight, đo thời gian, in PDF |
| `quiz-base.css`, `quiz-theme.css` | Kiểu chữ và màu |
| `prepx-quiz.js` | Riêng cho PREPX 2 và 3 |
| `index.html` | Trang chủ, khung làm bài, đồng hồ, lưu tiến độ và kết quả |
| `admin.html` | Trang giáo viên: theo dõi học sinh, cấp mã đăng nhập |
| `firebase-init.js` | Kết nối và đăng nhập Firebase |
| `firestore.rules` | Quy tắc ai được đọc, ghi dữ liệu. Dán vào Firebase Console, xem `HUONG-DAN-BAO-MAT.md` |
