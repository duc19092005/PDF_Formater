# PDF Formatter — Ghép & Sắp xếp Báo cáo PDF

Ứng dụng web chạy **100% offline trên máy cá nhân** (không tải file lên bất kỳ server nào bên ngoài), hỗ trợ chạy trên **Windows**, **Ubuntu** và **Arch Linux / Omarchy**.

## Tính năng chính

- **Tải nhiều file PDF cùng lúc**: Hỗ trợ kéo-thả hoặc chọn từ máy (file báo cáo chính + nhiều file phụ lục, phiếu nhận xét, bản vẽ, trang scan...).
- **Chèn trang vào giữa báo cáo**: Bấm **Chèn trước**, **Chèn sau**, hoặc **Chèn vào vị trí...** để chèn trang từ file khác vào bất kỳ vị trí nào (đầu, giữa, cuối).
- **Chọn khoảng trang**: Hỗ trợ nhập ví dụ `1-3, 5, 7-9` khi chèn hoặc thay thế (để trống = lấy tất cả trang của file).
- **Thay thế trang (Replace)**: Rất hữu ích khi bạn chừa sẵn trang trống trong Word/Docs để giữ nguyên **Số trang & Mục lục**, sau đó thay thế trang trống đó bằng file PDF bên ngoài.
- **Kéo-thả, xoay, xóa, nhân bản, chọn nhiều trang**: Chỉnh sửa trực quan với ảnh xem trước từng trang, hoàn tác (`Ctrl+Z`) / làm lại (`Ctrl+Y`).
- **Xuất PDF không giảm chất lượng**: Dùng `pdf-lib` sao chép nguyên đối tượng trang gốc (chữ vector giữ nguyên độ nét).

## Cách chạy nhanh

### Yêu cầu
- **Node.js** (khuyến nghị v18 trở lên) và `npm`.

### 1. Windows
Nhấp đúp vào `start.bat` hoặc mở PowerShell/CMD tại thư mục dự án:
```powershell
npm install
npm run dev
```

### 2. Linux (Ubuntu / Debian)
Cài Node.js nếu chưa có:
```bash
sudo apt update && sudo apt install -y nodejs npm
```
Chạy ứng dụng:
```bash
chmod +x start.sh
./start.sh
```

### 3. Linux (Arch / Omarchy)
Cài Node.js nếu chưa có:
```bash
sudo pacman -S --needed nodejs npm
```
Chạy ứng dụng:
```bash
chmod +x start.sh
./start.sh
```

Sau khi khởi động, mở trình duyệt tại địa chỉ được hiển thị (mặc định `http://localhost:5173`).

## Mẹo ghép báo cáo chuẩn (giữ đúng Số trang & Mục lục)

1. Trong Word / Google Docs, ở những chỗ cần chèn thêm tài liệu bên ngoài (nằm giữa các chương đã đánh số trang), hãy chèn sẵn số **trang trống** tương ứng bằng *Page Break* để Word tính đúng số trang và Mục lục.
2. Xuất file Word thành PDF (`Bao_cao.pdf`) và tải lên ứng dụng.
3. Trên thẻ trang trống đó, bấm biểu tượng **Thay thế trang** (mũi tên hai chiều) → chọn file PDF ngoài cần chèn vào.
4. Nếu chèn trang ở phần **chưa đánh số trang** (bìa, lời cảm ơn, nhận xét...) hoặc **cuối báo cáo** (phụ lục), bạn không cần tạo trang trống trước — chỉ cần dùng **Chèn trước / Chèn sau / Chèn vào vị trí...**.
