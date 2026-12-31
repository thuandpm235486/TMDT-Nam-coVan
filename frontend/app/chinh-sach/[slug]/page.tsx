import { notFound } from "next/navigation";
import { StoreInfoPage } from "@/features/storefront/components/StoreInfoPage";

const policies: Record<string, { title: string; paragraphs: string[] }> = {
  "giao-hang": { title: "Chính sách giao hàng", paragraphs: ["Mộc Chi Thảo tiếp nhận thông tin người nhận và địa chỉ để chuẩn bị đơn hàng. Thời gian chuẩn bị dự kiến từ 1 đến 2 ngày làm việc kể từ khi đơn được xác nhận.", "Giao nhanh dự kiến từ 2 đến 4 ngày làm việc sau khi gửi hàng. Phí tạm tính 30.000 đồng cho 1 kg đầu tiên, cộng 5.000 đồng cho mỗi 500 g tiếp theo. Một số quy cách chưa có khối lượng được tạm tính 0,5 kg mỗi sản phẩm; cửa hàng sẽ xác nhận phí và thời gian thực tế theo địa chỉ.", "Cửa hàng chọn đơn vị vận chuyển khi xuất giao. Khi nhận hàng, vui lòng kiểm tra tình trạng bao bì và liên hệ cửa hàng nếu phát hiện hàng bị hư hỏng hoặc không đúng đơn."] },
  "doi-tra": { title: "Chính sách đổi trả và hoàn tiền", paragraphs: ["Nếu sản phẩm nhận được không đúng đơn hoặc bao bì bị hư hỏng, vui lòng liên hệ Mộc Chi Thảo trong vòng 3 ngày kể từ khi nhận hàng.", "Khi liên hệ, bạn vui lòng cung cấp mã đơn hàng, mô tả vấn đề và hình ảnh sản phẩm hoặc bao bì để cửa hàng kiểm tra.", "Sau khi nhận đủ thông tin, cửa hàng sẽ trao đổi phương án đổi hàng hoặc hoàn tiền phù hợp. Thời gian xử lý dự kiến trong vòng 5 ngày làm việc."] },
  "bao-mat": { title: "Chính sách bảo mật thông tin", paragraphs: ["Mộc Chi Thảo tiếp nhận họ tên, số điện thoại, địa chỉ giao hàng và nội dung liên hệ do khách hàng cung cấp để xử lý yêu cầu và đơn hàng.", "Thông tin được lưu trong hệ thống quản lý của website và sử dụng cho việc liên hệ, xác nhận và theo dõi đơn hàng.", "Nếu cần kiểm tra, chỉnh sửa hoặc yêu cầu xóa thông tin đã gửi, vui lòng liên hệ Mộc Chi Thảo qua trang Liên hệ."] },
  "dieu-khoan": { title: "Điều khoản mua hàng", paragraphs: ["Khi đặt hàng, vui lòng kiểm tra tên sản phẩm, quy cách, số lượng và thông tin người nhận trước khi xác nhận đơn.", "Khách hàng có thể chọn thanh toán khi nhận hàng hoặc chuyển khoản. Thông tin thanh toán và giao hàng sẽ được cửa hàng xác nhận khi xử lý đơn.", "Tổng tiền hiển thị tại bước đặt hàng là tiền sản phẩm; phí vận chuyển được thông báo khi xác nhận đơn."] },
};

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = policies[slug];
  if (!policy) notFound();
  return <StoreInfoPage title={policy.title}>
    {policy.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
  </StoreInfoPage>;
}
